interface BarDatum {
  label: string;
  value: number;
  secondary?: number;
}

export function SimpleBarChart({
  data,
  primaryLabel = 'Principal',
  secondaryLabel,
  emptyText = 'Sin datos registrados en este período.',
  valueFormatter = (v: number) => String(v),
}: {
  data: BarDatum[];
  primaryLabel?: string;
  secondaryLabel?: string;
  emptyText?: string;
  valueFormatter?: (v: number) => string;
}) {
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.value, d.secondary ?? 0]));
  const hasAnyValue = data.some((d) => d.value > 0 || (d.secondary ?? 0) > 0);

  if (!hasAnyValue) {
    return (
      <div className="flex h-48 items-center justify-center rounded-lg border border-dashed border-hairline bg-subtle/40 px-4 text-center text-sm text-muted-ink">
        {emptyText}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-xs text-muted-ink">
        <span className="inline-flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-sm bg-[#0F4C81] dark:bg-blue-500" />
          {primaryLabel}
        </span>
        {secondaryLabel && (
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-600 dark:bg-teal-400" />
            {secondaryLabel}
          </span>
        )}
      </div>

      <div className="grid h-52 grid-cols-1 gap-2 sm:flex sm:items-end sm:gap-3">
        {data.map((d) => {
          const pct = Math.max(d.value > 0 ? 6 : 0, (d.value / maxVal) * 100);
          const pct2 =
            d.secondary !== undefined
              ? Math.max(d.secondary > 0 ? 6 : 0, (d.secondary / maxVal) * 100)
              : 0;
          return (
            <div key={d.label} className="flex flex-1 flex-col items-center gap-2">
              <div className="flex h-40 w-full items-end justify-center gap-1 border-b border-hairline pb-1">
                <div
                  title={`${d.label} · ${primaryLabel}: ${valueFormatter(d.value)}`}
                  style={{ height: `${pct}%` }}
                  className="w-full max-w-[28px] rounded-t-sm bg-[#0F4C81] transition-transform duration-200 dark:bg-blue-500"
                />
                {secondaryLabel && d.secondary !== undefined && (
                  <div
                    title={`${d.label} · ${secondaryLabel}: ${valueFormatter(d.secondary)}`}
                    style={{ height: `${pct2}%` }}
                    className="w-full max-w-[28px] rounded-t-sm bg-teal-600 transition-transform duration-200 dark:bg-teal-400"
                  />
                )}
              </div>
              <div className="text-center">
                <div className="text-[11px] font-medium text-secondary whitespace-nowrap">
                  {d.label}
                </div>
                <div className="font-mono text-[11px] tabular-nums text-muted-ink">
                  {valueFormatter(d.value)}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HorizontalProgressRow({
  label,
  value,
  max,
  meta,
}: {
  label: string;
  value: number;
  max: number;
  meta: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-4 text-sm">
        <span className="truncate font-medium text-ink">{label}</span>
        <span className="shrink-0 font-mono text-xs tabular-nums text-muted-ink">{meta}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
        <div
          className="h-full rounded-full bg-[#0F4C81] transition-all duration-300 dark:bg-blue-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
