import { handleWebhookIncoming } from '../../server/webhooks.ts';

interface ServerlessRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  [Symbol.asyncIterator]?: () => AsyncIterator<Uint8Array | string>;
}

interface ServerlessResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ServerlessResponse;
  json(data: unknown): void;
}

async function readJsonBody(req: ServerlessRequest): Promise<unknown> {
  if (req.body !== undefined) {
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch {
        return null;
      }
    }
    return req.body;
  }
  if (typeof req[Symbol.asyncIterator] !== 'function') return null;

  const chunks: Buffer[] = [];
  for await (const chunk of req as AsyncIterable<Uint8Array | string>) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : Buffer.from(chunk));
    if (chunks.reduce((sum, b) => sum + b.length, 0) > 256 * 1024) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default async function handler(
  req: ServerlessRequest,
  res: ServerlessResponse,
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Método no permitido. Usa POST.' });
    return;
  }

  try {
    const rawBody = await readJsonBody(req);
    const result = handleWebhookIncoming(rawBody, req.headers || {});
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json(result.body);
  } catch (err: unknown) {
    if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
      res.status(413).json({ error: 'El cuerpo del webhook excede el límite permitido.' });
      return;
    }
    res.status(400).json({ error: 'Cuerpo JSON inválido.' });
  }
}
