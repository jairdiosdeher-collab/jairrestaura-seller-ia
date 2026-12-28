import { useEffect, useState } from 'react';
import { Copy, RefreshCw, Send } from 'lucide-react';
import { formatTime, INTEGRATIONS_LIST } from '../../lib/constants';

interface WebhookStatusResponse {
  secretConfigured: boolean;
  recentCount: number;
  endpointPath: string;
  persistent?: boolean;
  authorized?: boolean;
  events: Array<{
    id: string;
    channel: string;
    receivedAt: string;
    verified: boolean;
    summary: string;
  }>;
}

export function IntegrationsView() {
  const [filter, setFilter] = useState<'todas' | 'conectada' | 'requiere_configuracion' | 'en_desarrollo'>('todas');
  const [whStatus, setWhStatus] = useState<WebhookStatusResponse | null>(null);
  const [testToken, setTestToken] = useState('');
  const [copied, setCopied] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);

  const webhookUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/api/webhooks/incoming`;

  async function loadWebhookStatus(tokenOverride?: string) {
    const token = (tokenOverride ?? testToken).trim();
    try {
      const res = await fetch('/api/webhooks/status', {
        headers: token ? { 'x-webhook-token': token } : {},
      });
      if (res.ok) {
        setWhStatus((await res.json()) as WebhookStatusResponse);
      } else {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setTestNotice(err.error || `No autorizado (${res.status}).`);
      }
    } catch {
      setWhStatus(null);
    }
  }

  useEffect(() => {
    loadWebhookStatus();
  }, []);

  async function sendWebhookCheck() {
    setTestNotice(null);
    const token = testToken.trim();
    try {
      const res = await fetch('/api/webhooks/incoming', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'x-webhook-token': token } : {}),
        },
        body: JSON.stringify({ channel: 'prueba-interna', eventType: 'verificacion_endpoint' }),
      });
      const data = (await res.json()) as { note?: string; error?: string };
      setTestNotice(res.ok ? data.note || 'Webhook recibido.' : data.error || `Rechazado (${res.status}).`);
      await loadWebhookStatus(token);
    } catch {
      setTestNotice('No fue posible contactar el servidor en este momento.');
    }
  }

  const filtered = INTEGRATIONS_LIST.filter((i) => (filter === 'todas' ? true : i.status === filter));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Conexiones e integraciones
        </h1>
        <p className="mt-1 text-sm text-secondary">
          Estado real y transparente de cada canal. Ninguna integración externa se simula como
          conectada.
        </p>
      </div>

      <div className="inline-flex flex-wrap gap-1 rounded-lg bg-subtle p-1">
        {[
          ['todas', 'Todas'],
          ['conectada', 'Conectadas'],
          ['requiere_configuracion', 'Requieren configuración'],
          ['en_desarrollo', 'En desarrollo'],
        ].map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k as typeof filter)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              filter === k ? 'bg-surface text-ink shadow-sm' : 'text-muted-ink hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Live Webhook Endpoint Info */}
      <div className="rounded-xl border border-hairline bg-surface p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Endpoint de Webhooks entrantes
            </h2>
            <p className="mt-1 text-xs text-secondary">
              Úsalo para conectar Make, formularios externos o Meta Webhooks cuando configures tus
              credenciales oficiales.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <code className="rounded-lg border border-hairline bg-canvas px-3 py-1.5 font-mono text-xs text-ink">
                {webhookUrl}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(webhookUrl).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Copiado' : 'Copiar URL'}
              </button>
            </div>
            {whStatus && (
              <p className="mt-2 text-xs text-muted-ink">
                Verificación por WEBHOOK_SECRET:{' '}
                <span className="font-medium text-ink">
                  {whStatus.secretConfigured
                    ? 'Exigida en servidor (bloquea envíos sin token válido)'
                    : 'No configurada — endpoint bloqueado (HTTP 503) por seguridad'}
                </span>{' '}
                · Almacenamiento temporal en memoria (sin persistencia).
                {whStatus.authorized ? ` Eventos visibles: ${whStatus.recentCount}.` : ''}
              </p>
            )}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={testToken}
                onChange={(e) => setTestToken(e.target.value)}
                placeholder="Token x-webhook-token (solo para probar, no se guarda)"
                className="w-full max-w-xs rounded-lg border border-hairline bg-canvas px-3 py-1.5 text-xs text-ink outline-none"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadWebhookStatus()}
              className="rounded-lg border border-hairline bg-canvas p-2 text-secondary hover:bg-subtle cursor-pointer"
              aria-label="Actualizar estado"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={sendWebhookCheck}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600"
            >
              <Send className="h-3.5 w-3.5" />
              Probar recepción
            </button>
          </div>
        </div>
        {testNotice && (
          <p className="mt-3 rounded-lg bg-subtle px-3 py-2 text-xs text-secondary">{testNotice}</p>
        )}
        {whStatus && whStatus.events.length > 0 && (
          <div className="mt-4 divide-y divide-hairline border-t border-hairline">
            {whStatus.events.slice(0, 4).map((ev) => (
              <div key={ev.id} className="flex items-center justify-between gap-4 py-2 text-xs">
                <span className="text-ink">
                  {ev.channel} · {ev.summary}
                </span>
                <span className="font-mono tabular-nums text-muted-ink">
                  {formatTime(ev.receivedAt)} · {ev.verified ? 'Verificado' : 'Sin firma'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Honest Integrations Matrix */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((item) => {
          const label =
            item.status === 'conectada'
              ? 'Conectada'
              : item.status === 'requiere_configuracion'
                ? 'Requiere configuración'
                : 'En desarrollo';
          const color =
            item.status === 'conectada'
              ? 'text-teal-700 dark:text-teal-400'
              : item.status === 'requiere_configuracion'
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-muted-ink';
          return (
            <div key={item.id} className="rounded-xl border border-hairline bg-surface p-5">
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <div className="text-[11px] text-muted-ink">{item.category}</div>
                  <h3 className="mt-0.5 font-display text-base font-semibold text-ink">
                    {item.name}
                  </h3>
                </div>
                <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{label}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-secondary">{item.description}</p>
              <p className="mt-2 border-t border-hairline pt-2 text-[11px] text-muted-ink">
                {item.setupNote}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
