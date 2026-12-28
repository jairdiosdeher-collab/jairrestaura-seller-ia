import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { ACTION_LABELS, TRIGGER_LABELS } from '../../lib/constants';
import type {
  AutomationAction,
  AutomationRule,
  AutomationTrigger,
  BusinessProfile,
} from '../../types';

interface AutomationsViewProps {
  business: BusinessProfile;
  automations: AutomationRule[];
  onSaveAutomation: (rule: AutomationRule, isNew: boolean) => void;
  onDeleteAutomation: (id: string) => void;
}

export function AutomationsView({
  business,
  automations,
  onSaveAutomation,
  onDeleteAutomation,
}: AutomationsViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [trigger, setTrigger] = useState<AutomationTrigger>('mensaje_recibido');
  const [conditionText, setConditionText] = useState('');
  const [action, setAction] = useState<AutomationAction>('responder_ia');
  const [actionDetail, setActionDetail] = useState('');

  function handleCreate() {
    if (!name.trim()) return;
    onSaveAutomation(
      {
        id: `auto-${Date.now()}`,
        businessId: business.id,
        name: name.trim(),
        trigger,
        conditionText: conditionText.trim() || TRIGGER_LABELS[trigger],
        action,
        actionDetail: actionDetail.trim() || ACTION_LABELS[action],
        enabled: true,
        executionsCount: 0,
        createdAt: new Date().toISOString(),
      },
      true,
    );
    setShowModal(false);
    setName('');
    setConditionText('');
    setActionDetail('');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Automatizaciones
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Define reglas claras de operación para que SELLER JAIR responda, registre prospectos,
            programe seguimientos o escale al administrador.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva regla
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {automations.map((rule) => (
          <div key={rule.id} className="rounded-xl border border-hairline bg-surface p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <h3 className="font-display text-base font-semibold text-ink">{rule.name}</h3>
                <p className="mt-1 text-xs text-muted-ink">
                  Ejecuciones registradas:{' '}
                  <span className="font-mono tabular-nums text-ink">{rule.executionsCount}</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  onClick={() => onSaveAutomation({ ...rule, enabled: !rule.enabled }, false)}
                  className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                    rule.enabled ? 'bg-[#0F4C81] dark:bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                      rule.enabled ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteAutomation(rule.id)}
                  className="rounded p-1 text-muted-ink hover:text-red-600 cursor-pointer"
                  aria-label={`Eliminar ${rule.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-hairline pt-3 text-xs">
              <div>
                <span className="font-semibold text-ink">CUANDO: </span>
                <span className="text-secondary">{TRIGGER_LABELS[rule.trigger]}</span>
                {rule.conditionText && (
                  <div className="mt-0.5 text-muted-ink">{rule.conditionText}</div>
                )}
              </div>
              <div>
                <span className="font-semibold text-[#0F4C81] dark:text-blue-400">ENTONCES: </span>
                <span className="text-secondary">{ACTION_LABELS[rule.action]}</span>
                {rule.actionDetail && (
                  <div className="mt-0.5 text-muted-ink">{rule.actionDetail}</div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">
                Crear regla de automatización
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded p-1 text-muted-ink hover:bg-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Nombre de la regla
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Detección de intención de compra"
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  CUANDO (disparador)
                </label>
                <select
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value as AutomationTrigger)}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                >
                  {Object.entries(TRIGGER_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Condición detallada (opcional)
                </label>
                <input
                  type="text"
                  value={conditionText}
                  onChange={(e) => setConditionText(e.target.value)}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  ENTONCES (acción)
                </label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as AutomationAction)}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                >
                  {Object.entries(ACTION_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Detalle de ejecución (opcional)
                </label>
                <input
                  type="text"
                  value={actionDetail}
                  onChange={(e) => setActionDetail(e.target.value)}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg border border-hairline px-4 py-2 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={!name.trim()}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer"
              >
                Guardar regla
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
