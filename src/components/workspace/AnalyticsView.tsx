import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { formatMoney } from '../../lib/constants';
import { exportCsvFile } from '../../lib/db';
import type { BusinessProfile, WorkspaceState } from '../../types';
import { HorizontalProgressRow, SimpleBarChart } from '../Charts';

interface AnalyticsViewProps {
  state: WorkspaceState;
  business: BusinessProfile;
}

export function AnalyticsView({ state, business }: AnalyticsViewProps) {
  const [period, setPeriod] = useState<'diaria' | 'semanal' | 'mensual'>('semanal');
  const bid = business.id;

  const contacts = state.contacts.filter((c) => c.businessId === bid);
  const conversations = state.conversations.filter((c) => c.businessId === bid && !c.isDemo);
  const sales = state.sales.filter((s) => s.businessId === bid && !s.isDemo && s.status === 'confirmada');
  const followUps = state.followUps.filter((f) => f.businessId === bid);
  const effectiveFollowUps = followUps.filter((f) => f.status === 'recuperado');
  const products = state.products.filter((p) => p.businessId === bid);

  const conversionRate =
    contacts.length > 0 ? Math.round((sales.length / contacts.length) * 100) : 0;
  const totalRevenue = sales.reduce((acc, s) => acc + s.amount, 0);

  const chartData = useMemo(() => {
    const now = new Date();
    if (period === 'diaria') {
      return Array.from({ length: 6 }, (_, i) => {
        const startHour = i * 4;
        const endHour = startHour + 4;
        const label = `${String(startHour).padStart(2, '0')}h`;
        const today = now.toISOString().slice(0, 10);
        const convCount = conversations.filter((c) => {
          if (c.createdAt.slice(0, 10) !== today) return false;
          const h = new Date(c.createdAt).getHours();
          return h >= startHour && h < endHour;
        }).length;
        const saleCount = sales.filter((s) => {
          if (s.createdAt.slice(0, 10) !== today) return false;
          const h = new Date(s.createdAt).getHours();
          return h >= startHour && h < endHour;
        }).length;
        return { label, value: convCount, secondary: saleCount };
      });
    }
    if (period === 'semanal') {
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(now.getDate() - (6 - i));
        const key = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '');
        return {
          label,
          value: conversations.filter((c) => c.createdAt.slice(0, 10) === key).length,
          secondary: sales.filter((s) => s.createdAt.slice(0, 10) === key).length,
        };
      });
    }
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('es-CO', { month: 'short' }).replace('.', '');
      return {
        label,
        value: contacts.filter((c) => c.createdAt.slice(0, 7) === key).length,
        secondary: sales.filter((s) => s.createdAt.slice(0, 7) === key).length,
      };
    });
  }, [period, conversations, sales, contacts]);

  const maxConsultations = Math.max(1, ...products.map((p) => p.consultationsCount));
  const sortedProducts = [...products].sort((a, b) => b.consultationsCount - a.consultationsCount);

  function exportReport() {
    exportCsvFile(
      ['Fecha', 'Cliente', 'Producto', 'Monto', 'Moneda', 'Estado', 'Canal'],
      state.sales
        .filter((s) => s.businessId === bid)
        .map((s) => [s.createdAt.slice(0, 10), s.contactName, s.productName, s.amount, s.currency, s.status, s.channel]),
      `informe-ventas-${business.name.toLowerCase().replace(/\s+/g, '-')}.csv`,
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Analítica comercial
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Indicadores calculados estrictamente con registros reales (excluyendo conversaciones de
            prueba).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg bg-subtle p-1">
            {(['diaria', 'semanal', 'mensual'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition cursor-pointer ${
                  period === p ? 'bg-surface text-ink shadow-sm' : 'text-muted-ink hover:text-ink'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={exportReport}
            disabled={state.sales.filter((s) => s.businessId === bid).length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink hover:bg-subtle disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar informe CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        {[
          ['Conversaciones atendidas', String(conversations.length)],
          ['Clientes captados', String(contacts.length)],
          ['Tasa de conversión', `${conversionRate}%`],
          ['Ventas registradas', String(sales.length)],
          ['Seguimientos efectivos', String(effectiveFollowUps.length)],
          ['Ingresos confirmados', formatMoney(totalRevenue, business.currency)],
        ].map(([label, val]) => (
          <div key={label} className="rounded-xl border border-hairline bg-surface p-4">
            <div className="text-[11px] font-medium text-muted-ink">{label}</div>
            <div className="mt-2 font-mono text-lg font-semibold tabular-nums text-ink">{val}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-8">
          <h2 className="font-display text-base font-semibold text-ink">
            Tendencia {period}
          </h2>
          <p className="mb-4 text-xs text-muted-ink">
            {period === 'mensual'
              ? 'Contactos captados vs ventas confirmadas por mes'
              : 'Conversaciones reales vs ventas confirmadas'}
          </p>
          <SimpleBarChart
            data={chartData}
            primaryLabel={period === 'mensual' ? 'Contactos' : 'Conversaciones'}
            secondaryLabel="Ventas confirmadas"
            emptyText="Sin actividad real registrada en este rango de fechas."
          />
        </div>

        <div className="rounded-xl border border-hairline bg-surface p-6 lg:col-span-4">
          <h2 className="font-display text-base font-semibold text-ink">
            Productos más consultados
          </h2>
          <p className="mb-4 text-xs text-muted-ink">
            Conteo real según menciones detectadas por SELLER JAIR
          </p>
          <div className="space-y-4">
            {sortedProducts.slice(0, 5).map((p) => (
              <HorizontalProgressRow
                key={p.id}
                label={p.name}
                value={p.consultationsCount}
                max={maxConsultations}
                meta={`${p.consultationsCount} consultas`}
              />
            ))}
            {sortedProducts.length === 0 && (
              <p className="text-xs text-muted-ink">No hay productos registrados.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
