import { ArrowRight, MessageSquare, Package, Plus, UserPlus } from 'lucide-react';
import {
  formatDateShort,
  formatMoney,
  INTEGRATIONS_LIST,
} from '../../lib/constants';
import { computeGrowthLevels } from '../../lib/levels';
import type { AIStatusResponse, BusinessProfile, WorkspaceState } from '../../types';
import { SimpleBarChart } from '../Charts';

interface DashboardViewProps {
  state: WorkspaceState;
  business: BusinessProfile;
  aiStatus: AIStatusResponse;
  onNavigate: (tab: string) => void;
  onOpenNewSale: () => void;
}

export function DashboardView({
  state,
  business,
  aiStatus,
  onNavigate,
  onOpenNewSale,
}: DashboardViewProps) {
  const bid = business.id;
  const contacts = state.contacts.filter((c) => c.businessId === bid);
  const conversations = state.conversations.filter((c) => c.businessId === bid && !c.isDemo);
  const opportunities = contacts.filter((c) =>
    ['prospecto', 'interesado', 'negociacion'].includes(c.status),
  );
  const confirmedSales = state.sales.filter(
    (s) => s.businessId === bid && !s.isDemo && s.status === 'confirmada',
  );
  const pendingFollowUps = state.followUps.filter(
    (f) => f.businessId === bid && f.status === 'pendiente',
  );
  const totalRevenue = confirmedSales.reduce((acc, s) => acc + s.amount, 0);
  const sellerMessagesCount = state.conversations
    .filter((c) => c.businessId === bid)
    .reduce((acc, c) => acc + c.messages.filter((m) => m.sender === 'seller').length, 0);

  const levels = computeGrowthLevels(state, bid);
  const currentLevel = levels.filter((l) => l.unlocked).pop() ?? null;
  const nextLevel = levels.find((l) => !l.unlocked) ?? levels[levels.length - 1];

  // Real last-7-days chart from contacts & conversations
  const dayData = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '');
    const convCount = conversations.filter((c) => c.createdAt.slice(0, 10) === key).length;
    const contactCount = contacts.filter((c) => c.createdAt.slice(0, 10) === key).length;
    return { label, value: convCount, secondary: contactCount };
  });

  const activeIntegrations = INTEGRATIONS_LIST.filter((i) => i.status === 'conectada').length;
  const recentAudit = state.auditLogs.filter((a) => a.businessId === bid).slice(0, 6);
  const geminiStatus =
    aiStatus.geminiStatus ||
    (aiStatus.geminiConfigured ? 'configurado_sin_verificar' : 'no_configurado');
  const geminiStatusText =
    geminiStatus === 'disponible'
      ? 'Gemini verificado en servidor'
      : geminiStatus === 'fallo_reciente'
        ? 'Gemini con fallo reciente (usando Motor Local)'
        : geminiStatus === 'configurado_sin_verificar'
          ? 'Gemini configurado (sin verificar aún)'
          : 'Motor Local gratuito activo';

  const activeEngineText =
    business.aiProvider === 'gemini'
      ? geminiStatus === 'no_configurado'
        ? 'Gemini sin clave (usando Motor Local)'
        : geminiStatusText
      : business.aiProvider === 'local'
        ? 'Motor Local gratuito activo'
        : business.aiProvider === 'ollama'
          ? aiStatus.ollamaConfigured
            ? 'Ollama configurado en servidor'
            : 'Ollama pendiente de configuración'
          : business.aiProvider === 'koboldcpp'
            ? aiStatus.koboldConfigured
              ? 'KoboldCpp configurado en servidor'
              : 'KoboldCpp pendiente de configuración'
            : business.aiProvider === 'custom'
              ? aiStatus.customConfigured
                ? 'API compatible configurada'
                : 'API compatible pendiente'
              : `Automático · ${geminiStatusText}`;

  const kpis = [
    { label: 'Clientes nuevos', value: String(contacts.length), meta: 'Total registrados en CRM' },
    { label: 'Conversaciones recibidas', value: String(conversations.length), meta: 'Excluye pruebas demo' },
    { label: 'Oportunidades de venta', value: String(opportunities.length), meta: 'Prospectos en gestión' },
    { label: 'Ventas confirmadas', value: String(confirmedSales.length), meta: 'Verificadas manualmente' },
    { label: 'Seguimientos pendientes', value: String(pendingFollowUps.length), meta: 'En cola de recordatorios' },
    { label: 'Ingresos registrados', value: formatMoney(totalRevenue, business.currency), meta: 'Solo ventas confirmadas' },
    { label: 'Actividad del asistente', value: String(sellerMessagesCount), meta: 'Mensajes enviados por SELLER JAIR' },
    { label: 'Conexiones activas', value: `${activeIntegrations}/${INTEGRATIONS_LIST.length}`, meta: activeEngineText },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Resumen comercial
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Todas las cifras provienen exclusivamente de registros reales guardados en {business.name}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('inbox')}
            className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-subtle whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Nueva conversación
          </button>
          <button
            type="button"
            onClick={onOpenNewSale}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C81] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            <Plus className="h-3.5 w-3.5" />
            Registrar venta real
          </button>
        </div>
      </div>

      {/* KPI Grid (single-level border hairline, tabular nums) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="rounded-xl border border-hairline bg-surface p-5">
            <div className="text-xs font-medium text-muted-ink">{kpi.label}</div>
            <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-ink">
              {kpi.value}
            </div>
            <div className="mt-1 text-xs text-secondary">{kpi.meta}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Commercial Activity Chart */}
        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-8">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">
                Actividad comercial (últimos 7 días)
              </h2>
              <p className="text-xs text-muted-ink">
                Conversaciones recibidas y contactos registrados en CRM
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F4C81] hover:underline cursor-pointer dark:text-blue-400"
            >
              Ver analítica completa
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <SimpleBarChart
            data={dayData}
            primaryLabel="Conversaciones"
            secondaryLabel="Contactos"
            emptyText="Aún no hay conversaciones ni contactos registrados en los últimos 7 días. Inicia una prueba en el Centro de conversaciones o registra un contacto en CRM."
          />
        </div>

        {/* Next Level Status */}
        <div className="flex flex-col justify-between rounded-xl border border-hairline bg-surface p-6 lg:col-span-4">
          <div>
            <div className="text-xs font-medium text-muted-ink">Nivel de crecimiento actual</div>
            <div className="mt-1 font-display text-xl font-bold text-ink">
              {currentLevel ? currentLevel.name : 'En inicio'}
            </div>
            <p className="mt-1 text-xs text-secondary">
              Siguiente meta: <span className="font-semibold text-ink">{nextLevel.name}</span> (
              {nextLevel.progressPercent}%)
            </p>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className="h-full rounded-full bg-[#0F4C81] transition-all dark:bg-blue-500"
                style={{ width: `${nextLevel.progressPercent}%` }}
              />
            </div>

            <div className="mt-5 space-y-2.5">
              {nextLevel.requirements.map((req) => (
                <div key={req.label} className="flex items-center justify-between text-xs">
                  <span className="text-secondary">{req.label}</span>
                  <span className="font-mono tabular-nums text-ink">
                    {req.current} / {req.target}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('levels')}
            className="mt-6 w-full rounded-lg border border-hairline bg-canvas py-2.5 text-xs font-medium text-ink transition hover:bg-subtle cursor-pointer"
          >
            Ver plan de niveles
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Quick Start Onboarding */}
        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-ink">Acciones rápidas</h2>
          <p className="mt-1 text-xs text-muted-ink">
            Configura tu operación sin inventar datos ficticios
          </p>
          <div className="mt-4 divide-y divide-hairline">
            {[
              {
                icon: Package,
                title: 'Revisar o editar catálogo oficial',
                meta: `${state.products.filter((p) => p.businessId === bid).length} registros`,
                tab: 'catalog',
              },
              {
                icon: UserPlus,
                title: 'Registrar cliente potencial en CRM',
                meta: `${contacts.length} contactos`,
                tab: 'crm',
              },
              {
                icon: MessageSquare,
                title: 'Probar respuestas de SELLER JAIR',
                meta: activeEngineText,
                tab: 'agent',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.title}
                  type="button"
                  onClick={() => onNavigate(item.tab)}
                  className="flex w-full items-center justify-between gap-3 py-3.5 text-left transition hover:opacity-80 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon className="h-4 w-4 shrink-0 text-[#0F4C81] dark:text-blue-400" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-ink">{item.title}</div>
                      <div className="truncate text-xs text-muted-ink">{item.meta}</div>
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-ink" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Recent Real Activity Log */}
        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-ink">
              Registro reciente de actividad
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-muted-ink hover:text-ink cursor-pointer"
            >
              Ver auditoría
            </button>
          </div>

          {recentAudit.length === 0 ? (
            <p className="mt-4 text-sm text-muted-ink">Sin actividad registrada todavía.</p>
          ) : (
            <div className="mt-4 divide-y divide-hairline">
              {recentAudit.map((entry) => (
                <div key={entry.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-ink">{entry.action}</div>
                    <div className="truncate text-xs text-secondary">{entry.detail}</div>
                  </div>
                  <div className="shrink-0 text-right text-[11px] text-muted-ink font-mono tabular-nums">
                    <div>{formatDateShort(entry.createdAt)}</div>
                    <div>{entry.actor}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
