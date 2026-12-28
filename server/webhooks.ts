import crypto from 'node:crypto';

export interface WebhookLogEntry {
  id: string;
  channel: string;
  eventType: string;
  receivedAt: string;
  verified: boolean;
}

export interface WebhookAuthResult {
  secretConfigured: boolean;
  tokenProvided: boolean;
  authorized: boolean;
}

export interface WebhookResponsePayload {
  status: number;
  body: Record<string, unknown>;
}

const MAX_WEBHOOK_LOGS = 50;
const webhookLogs: WebhookLogEntry[] = [];

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getHeaderValue(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string {
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(raw)) return String(raw[0] || '').trim();
  return typeof raw === 'string' ? raw.trim() : '';
}

export function getWebhookSecret(): string | null {
  const secret = process.env.WEBHOOK_SECRET?.trim();
  return secret ? secret : null;
}

export function verifyWebhookAuth(
  headers: Record<string, string | string[] | undefined>,
): WebhookAuthResult {
  const secret = getWebhookSecret();
  const provided = getHeaderValue(headers, 'x-webhook-token');
  if (!secret) {
    return {
      secretConfigured: false,
      tokenProvided: Boolean(provided),
      authorized: false,
    };
  }
  return {
    secretConfigured: true,
    tokenProvided: Boolean(provided),
    authorized: Boolean(provided) && timingSafeEqualStr(secret, provided),
  };
}

function sanitizeChannel(raw: unknown): string {
  const cleaned = String(raw || 'webhook')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32);
  return cleaned || 'webhook';
}

function sanitizeEventType(raw: unknown): string {
  // Store only short non-PII event type labels (strip emails, digits sequences, newlines)
  const str = String(raw || 'evento_recibido')
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[redacted]')
    .replace(/\d{6,}/g, '[redacted]')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, 60);
  return str || 'evento_recibido';
}

export function handleWebhookIncoming(
  rawBody: unknown,
  headers: Record<string, string | string[] | undefined>,
): WebhookResponsePayload {
  const auth = verifyWebhookAuth(headers);

  // Fail closed: reject unauthenticated requests when WEBHOOK_SECRET is unset
  if (!auth.secretConfigured) {
    return {
      status: 503,
      body: {
        error:
          'WEBHOOK_SECRET no está configurado en el servidor. El webhook rechaza eventos públicos por seguridad.',
        accepted: false,
      },
    };
  }

  if (!auth.authorized) {
    return {
      status: 401,
      body: {
        error: 'Token de webhook inválido o ausente (encabezado x-webhook-token).',
        accepted: false,
      },
    };
  }

  if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return {
      status: 400,
      body: {
        error: 'El cuerpo del webhook debe ser un objeto JSON válido.',
        accepted: false,
      },
    };
  }

  const body = rawBody as Record<string, unknown>;
  const channel = sanitizeChannel(body.channel);
  const eventType = sanitizeEventType(body.eventType ?? body.event);

  const entry: WebhookLogEntry = {
    id: crypto.randomUUID(),
    channel,
    eventType,
    receivedAt: new Date().toISOString(),
    verified: true,
  };

  webhookLogs.unshift(entry);
  if (webhookLogs.length > MAX_WEBHOOK_LOGS) webhookLogs.pop();

  return {
    status: 200,
    body: {
      accepted: true,
      id: entry.id,
      verified: true,
      persisted: false,
      note: 'Evento autenticado con WEBHOOK_SECRET y registrado únicamente en memoria temporal del servidor (sin base de datos persistente ni envío externo).',
    },
  };
}

export function handleWebhookStatus(
  headers: Record<string, string | string[] | undefined>,
  isAdminSessionValid?: (bearerToken: string) => boolean,
): WebhookResponsePayload {
  const auth = verifyWebhookAuth(headers);
  const authHeader = getHeaderValue(headers, 'authorization');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const envPass = process.env.ADMIN_PASSCODE?.trim();

  const bearerMatchesSecret = Boolean(
    bearer &&
      ((envPass && timingSafeEqualStr(envPass, bearer)) ||
        (getWebhookSecret() && timingSafeEqualStr(getWebhookSecret()!, bearer)) ||
        (isAdminSessionValid ? isAdminSessionValid(bearer) : false)),
  );

  // Explicit invalid token attempt gets 401
  if (auth.tokenProvided && !auth.authorized) {
    return {
      status: 401,
      body: { error: 'Token inválido para consultar eventos del webhook.' },
    };
  }

  const canReadEvents = auth.authorized || bearerMatchesSecret;

  return {
    status: 200,
    body: {
      secretConfigured: auth.secretConfigured,
      endpointPath: '/api/webhooks/incoming',
      persistent: false,
      authorized: canReadEvents,
      recentCount: canReadEvents ? webhookLogs.length : 0,
      events: canReadEvents
        ? webhookLogs.slice(0, 10).map((ev) => ({
            id: ev.id,
            channel: ev.channel,
            receivedAt: ev.receivedAt,
            verified: ev.verified,
            summary: ev.eventType,
          }))
        : [],
    },
  };
}
