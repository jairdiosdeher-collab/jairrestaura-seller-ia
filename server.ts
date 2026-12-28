import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { generateSellerReply, getAIStatus, type SellerChatRequest } from './server/ai.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// In-memory webhook event log (capped at 50 entries)
interface WebhookLog {
  id: string;
  channel: string;
  receivedAt: string;
  verified: boolean;
  summary: string;
}

const webhookLogs: WebhookLog[] = [];

// In-memory admin security lock state (hashed with scrypt)
interface StoredAdminHash {
  salt: string;
  hash: string;
}
let claimedAdminHash: StoredAdminHash | null = null;
const activeSessions = new Map<string, { createdAt: string; role: string }>();

function hashPassword(password: string): StoredAdminHash {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, stored: StoredAdminHash): boolean {
  const derived = crypto.scryptSync(password, stored.salt, 64);
  const expected = Buffer.from(stored.hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function getEnvPasscode(): string | null {
  const val = process.env.ADMIN_PASSCODE?.trim();
  return val ? val : null;
}

function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

// --- AI Routes ---
app.get('/api/ai/status', (_req: Request, res: Response) => {
  res.json(getAIStatus());
});

app.post('/api/ai/chat', async (req: Request, res: Response) => {
  try {
    const body = req.body as Partial<SellerChatRequest>;
    if (!body || typeof body.userMessage !== 'string' || !body.userMessage.trim()) {
      res.status(400).json({ error: 'El mensaje del cliente es obligatorio.' });
      return;
    }

    const payload: SellerChatRequest = {
      provider: body.provider || 'auto',
      userMessage: body.userMessage.trim().slice(0, 2000),
      history: Array.isArray(body.history) ? body.history.slice(-12) : [],
      business: {
        name: String(body.business?.name || 'JAIRRESTAURA SELLER IA').slice(0, 120),
        director: String(body.business?.director || 'Pastor Psicólogo Jair Hernández').slice(0, 120),
        sector: String(body.business?.sector || 'Servicios y Automatización Comercial').slice(0, 120),
        currency: String(body.business?.currency || 'COP').slice(0, 10),
        toneGuidelines: String(body.business?.toneGuidelines || '').slice(0, 600),
        objectionGuidelines: String(body.business?.objectionGuidelines || '').slice(0, 600),
        welcomeMessage: String(body.business?.welcomeMessage || '').slice(0, 400),
      },
      catalog: Array.isArray(body.catalog) ? body.catalog.slice(0, 50) : [],
      faqs: Array.isArray(body.faqs) ? body.faqs.slice(0, 40) : [],
      contactName: typeof body.contactName === 'string' ? body.contactName.slice(0, 80) : undefined,
      contactAuthorized: Boolean(body.contactAuthorized),
      ownerName: typeof body.ownerName === 'string' ? body.ownerName.slice(0, 120) : undefined,
    };

    const result = await generateSellerReply(payload);
    res.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al procesar la respuesta de IA.';
    const statusCode =
      message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('no está configurad')
        ? 400
        : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
          ? 429
          : 502;
    res.status(statusCode).json({ error: message });
  }
});

// --- Webhook Architecture Routes ---
app.get('/api/webhooks/status', (_req: Request, res: Response) => {
  res.json({
    secretConfigured: Boolean(process.env.WEBHOOK_SECRET?.trim()),
    recentCount: webhookLogs.length,
    endpointPath: '/api/webhooks/incoming',
    events: webhookLogs.slice(0, 10),
  });
});

app.post('/api/webhooks/incoming', (req: Request, res: Response) => {
  const configuredSecret = process.env.WEBHOOK_SECRET?.trim();
  const providedHeader = String(req.headers['x-webhook-token'] || '');
  let verified = false;

  if (configuredSecret) {
    const a = Buffer.from(configuredSecret);
    const b = Buffer.from(providedHeader);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Token de webhook inválido.' });
      return;
    }
    verified = true;
  }

  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {};
  const channel = String(body.channel || 'webhook').slice(0, 40);
  const summary = String(body.event || body.message || 'Evento recibido').slice(0, 160);

  const entry: WebhookLog = {
    id: crypto.randomUUID(),
    channel,
    receivedAt: new Date().toISOString(),
    verified,
    summary,
  };
  webhookLogs.unshift(entry);
  if (webhookLogs.length > 50) webhookLogs.pop();

  res.status(200).json({
    accepted: true,
    id: entry.id,
    verified,
    note: configuredSecret
      ? 'Evento verificado con WEBHOOK_SECRET y registrado en memoria del servidor.'
      : 'Evento recibido en modo arquitectura (configura WEBHOOK_SECRET en el entorno para exigir verificación).',
  });
});

// --- Security Lock & Admin Session Routes (Optional Workspace Lock) ---
app.get('/api/auth/status', (req: Request, res: Response) => {
  const envConfigured = Boolean(getEnvPasscode());
  const claimed = Boolean(claimedAdminHash);
  const token = extractBearer(req);
  const sessionValid = token ? activeSessions.has(token) : false;

  res.json({
    envConfigured,
    claimed,
    configured: envConfigured || claimed,
    authenticated: sessionValid,
    activeSessionsCount: activeSessions.size,
  });
});

app.post('/api/auth/setup', (req: Request, res: Response) => {
  if (getEnvPasscode()) {
    res.status(409).json({ error: 'Ya existe una clave ADMIN_PASSCODE configurada en el servidor.' });
    return;
  }
  if (claimedAdminHash) {
    res.status(409).json({ error: 'La clave de administrador ya fue configurada.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (password.length < 8) {
    res.status(400).json({ error: 'La clave debe tener al menos 8 caracteres.' });
    return;
  }
  claimedAdminHash = hashPassword(password);
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, { createdAt: new Date().toISOString(), role: 'propietario' });
  res.json({ token, authenticated: true });
});

app.post('/api/auth/login', (req: Request, res: Response) => {
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password) {
    res.status(400).json({ error: 'Ingresa la clave de administrador.' });
    return;
  }

  const envPass = getEnvPasscode();
  let ok = false;
  if (envPass) {
    const a = Buffer.from(envPass);
    const b = Buffer.from(password);
    ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  } else if (claimedAdminHash) {
    ok = verifyPassword(password, claimedAdminHash);
  } else {
    res.status(400).json({ error: 'Aún no se ha configurado una clave de administrador.' });
    return;
  }

  if (!ok) {
    res.status(401).json({ error: 'Clave incorrecta.' });
    return;
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(token, { createdAt: new Date().toISOString(), role: 'propietario' });
  res.json({ token, authenticated: true });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = extractBearer(req);
  if (token) activeSessions.delete(token);
  res.json({ authenticated: false });
});

// --- Frontend Serving (Vite in dev, dist in prod) ---
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`JAIRRESTAURA SELLER IA server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
