import { handleWebhookStatus } from '../../server/webhooks.ts';

interface ServerlessRequest {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface ServerlessResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ServerlessResponse;
  json(data: unknown): void;
}

export default function handler(req: ServerlessRequest, res: ServerlessResponse): void {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Método no permitido. Usa GET.' });
    return;
  }

  const result = handleWebhookStatus(req.headers || {});
  res.setHeader('Cache-Control', 'no-store');
  res.status(result.status).json(result.body);
}
