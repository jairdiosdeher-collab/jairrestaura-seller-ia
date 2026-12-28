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

  const envConfigured = Boolean(process.env.ADMIN_PASSCODE?.trim());
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    envConfigured,
    claimed: false,
    configured: envConfigured,
    authenticated: false,
    activeSessionsCount: 0,
    serverlessMode: true,
  });
}
