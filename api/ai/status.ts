import { getAIStatus } from '../../server/ai.ts';

interface ServerlessRequest {
  method?: string;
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

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(getAIStatus());
}
