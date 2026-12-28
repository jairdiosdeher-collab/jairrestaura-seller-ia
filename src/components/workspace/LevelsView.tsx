import { CheckCircle2, Lock } from 'lucide-react';
import { computeGrowthLevels } from '../../lib/levels';
import type { BusinessProfile, WorkspaceState } from '../../types';

interface LevelsViewProps {
  state: WorkspaceState;
  business: BusinessProfile;
}

export function LevelsView({ state, business }: LevelsViewProps) {
  const levels = computeGrowthLevels(state, business.id);
  const unlockedCount = levels.filter((l) => l.unlocked).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Niveles de crecimiento empresarial
        </h1>
        <p className="mt-1 text-sm text-secondary">
          Los niveles se desbloquean únicamente mediante resultados reales registrados y
          verificables (excluyendo pruebas de demostración). Desbloqueados hoy:{' '}
          <span className="font-mono font-semibold tabular-nums text-ink">
            {unlockedCount} / {levels.length}
          </span>
          .
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {levels.map((lvl, idx) => (
          <div key={lvl.id} className="rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="font-mono text-xs text-muted-ink">Nivel 0{idx + 1}</div>
                <h2 className="mt-1 font-display text-xl font-bold text-ink">{lvl.name}</h2>
                <p className="text-sm font-medium text-secondary">{lvl.subtitle}</p>
              </div>
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${
                  lvl.unlocked
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-muted-ink'
                }`}
              >
                {lvl.unlocked ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Desbloqueado
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    {lvl.progressPercent}% completado
                  </>
                )}
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-secondary">{lvl.objective}</p>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-subtle">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  lvl.unlocked ? 'bg-teal-600 dark:bg-teal-400' : 'bg-[#0F4C81] dark:bg-blue-500'
                }`}
                style={{ width: `${lvl.progressPercent}%` }}
              />
            </div>

            <div className="mt-5 space-y-2 border-t border-hairline pt-4">
              <div className="text-xs font-semibold text-ink">Indicadores requeridos</div>
              {lvl.requirements.map((r) => (
                <div key={r.label} className="flex items-center justify-between text-xs">
                  <span className={r.met ? 'text-teal-700 dark:text-teal-400 font-medium' : 'text-secondary'}>
                    {r.label}
                  </span>
                  <span className="font-mono tabular-nums text-ink">
                    {r.current.toLocaleString('es-CO')} / {r.target.toLocaleString('es-CO')}
                  </span>
                </div>
              ))}
            </div>

            <div className="mt-4 border-t border-hairline pt-4">
              <div className="text-xs font-semibold text-ink">Recomendaciones</div>
              <ul className="mt-2 space-y-1 text-xs text-secondary">
                {lvl.recommendations.map((rec) => (
                  <li key={rec}>• {rec}</li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
