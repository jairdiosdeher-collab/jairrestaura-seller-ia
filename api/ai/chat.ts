import { generateSellerReply, sanitizeChatPayload } from '../../server/ai.ts';

interface ServerlessRequest {
  method?: string;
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
    if (chunks.reduce((sum, b) => sum + b.length, 0) > 1024 * 1024) {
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
    const payload = sanitizeChatPayload(rawBody);
    if (!payload) {
      res.status(400).json({ error: 'El mensaje del cliente es obligatorio.' });
      return;
    }

    const result = await generateSellerReply(payload);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Error al procesar la respuesta de IA.';
    if (message === 'PAYLOAD_TOO_LARGE') {
      res.status(413).json({ error: 'La solicitud excede el tamaño permitido (1 MB).' });
      return;
    }
    const statusCode =
      message.includes('API_KEY_INVALID') ||
      message.includes('PERMISSION_DENIED') ||
      message.includes('no está configurad')
        ? 400
        : message.includes('RESOURCE_EXHAUSTED') || message.includes('429')
          ? 429
          : 502;
    res.status(statusCode).json({ error: message });
  }
}
