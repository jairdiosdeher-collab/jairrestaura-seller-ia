import { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { formatDateShort, LEAD_STATUS_LABELS } from '../../lib/constants';
import type { BusinessProfile, Campaign, Contact, LeadStatus } from '../../types';

interface CampaignsViewProps {
  business: BusinessProfile;
  contacts: Contact[];
  campaigns: Campaign[];
  onSaveCampaign: (campaign: Campaign, isNew: boolean) => void;
  onDeleteCampaign: (id: string) => void;
}

export function CampaignsView({
  business,
  contacts,
  campaigns,
  onSaveCampaign,
  onDeleteCampaign,
}: CampaignsViewProps) {
  const [showModal, setShowModal] = useState(false);
  const [name, setName] = useState('');
  const [channel, setChannel] = useState<Campaign['channel']>('whatsapp');
  const [targetStatuses, setTargetStatuses] = useState<LeadStatus[]>(['interesado', 'prospecto']);
  const [messageTemplate, setMessageTemplate] = useState(
    'Hola {{nombre}}, te compartimos una novedad oficial de {{negocio}}. Si prefieres no recibir más mensajes, solo indícanoslo.',
  );
  const [scheduledFor, setScheduledFor] = useState('');

  const segmentationStats = useMemo(() => {
    const matching = contacts.filter((c) => targetStatuses.includes(c.status));
    const authorized = matching.filter((c) => c.consent);
    return {
      matching: matching.length,
      authorized: authorized.length,
      excluded: matching.length - authorized.length,
    };
  }, [contacts, targetStatuses]);

  function toggleStatus(s: LeadStatus) {
    setTargetStatuses((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s],
    );
  }

  function handleCreate() {
    if (!name.trim() || !messageTemplate.trim()) return;
    onSaveCampaign(
      {
        id: `cmp-${Date.now()}`,
        businessId: business.id,
        name: name.trim(),
        channel,
        targetStatuses,
        messageTemplate: messageTemplate.trim(),
        scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : null,
        recipientCount: segmentationStats.authorized,
        excludedNoConsentCount: segmentationStats.excluded,
        status: scheduledFor ? 'pendiente_api' : 'borrador',
        createdAt: new Date().toISOString(),
      },
      true,
    );
    setShowModal(false);
    setName('');
    setScheduledFor('');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Constructor de campañas
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Redacta mensajes y segmenta exclusivamente contactos con consentimiento explícito.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva campaña
        </button>
      </div>

      <div className="rounded-xl border border-hairline bg-surface p-4 text-xs text-secondary">
        Cumplimiento: el envío masivo automático requiere conectar la API oficial del canal
        (WhatsApp Business Cloud API o proveedor SMTP) en Integraciones. Por seguridad, no se
        simulan envíos externos.
      </div>

      {campaigns.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-10 text-center">
          <p className="text-sm font-medium text-ink">No hay campañas creadas todavía</p>
          <p className="mt-1 text-xs text-muted-ink">
            Prepara tus borradores segmentados respetando el consentimiento de cada contacto.
          </p>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="mt-4 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            Crear primera campaña
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {campaigns.map((cmp) => (
            <div key={cmp.id} className="rounded-xl border border-hairline bg-surface p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="font-display text-base font-semibold text-ink">{cmp.name}</h3>
                  <div className="mt-1 text-xs text-muted-ink">
                    Canal: {cmp.channel} ·{' '}
                    {cmp.status === 'borrador'
                      ? 'Borrador local'
                      : cmp.status === 'pendiente_api'
                        ? 'Pendiente de conectar API'
                        : 'Programada'}
                    {cmp.scheduledFor ? ` · ${formatDateShort(cmp.scheduledFor)}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteCampaign(cmp.id)}
                  className="rounded p-1 text-muted-ink hover:text-red-600 cursor-pointer"
                  aria-label={`Eliminar ${cmp.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-3 rounded-lg bg-canvas p-3 text-xs leading-relaxed text-secondary">
                {cmp.messageTemplate}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-ink">
                <span>
                  Autorizados:{' '}
                  <strong className="font-mono tabular-nums text-teal-700 dark:text-teal-400">
                    {cmp.recipientCount}
                  </strong>
                </span>
                <span>
                  Excluidos sin consentimiento:{' '}
                  <strong className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    {cmp.excludedNoConsentCount}
                  </strong>
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">
                Nueva campaña autorizada
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded p-1 text-muted-ink hover:bg-subtle cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Nombre de la campaña
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Invitación taller mensual"
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">Canal</label>
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as Campaign['channel'])}
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="correo">Correo electrónico</option>
                    <option value="instagram">Instagram</option>
                    <option value="messenger">Messenger</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">
                    Programar fecha (opcional)
                  </label>
                  <input
                    type="date"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-medium text-secondary">
                  Segmentar por estado comercial
                </label>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(LEAD_STATUS_LABELS).map(([k, v]) => {
                    const active = targetStatuses.includes(k as LeadStatus);
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => toggleStatus(k as LeadStatus)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                          active
                            ? 'border-[#0F4C81] bg-[#0F4C81] text-white dark:border-blue-500 dark:bg-blue-600'
                            : 'border-hairline bg-canvas text-secondary'
                        }`}
                      >
                        {v}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-muted-ink">
                  Contactos autorizados incluidos:{' '}
                  <strong className="font-mono tabular-nums text-ink">
                    {segmentationStats.authorized}
                  </strong>{' '}
                  · Excluidos por falta de consentimiento:{' '}
                  <strong className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                    {segmentationStats.excluded}
                  </strong>
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Mensaje comercial (variables: {'{{nombre}}'}, {'{{negocio}}'})
                </label>
                <textarea
                  rows={3}
                  value={messageTemplate}
                  onChange={(e) => setMessageTemplate(e.target.value)}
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
                disabled={!name.trim() || !messageTemplate.trim()}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer"
              >
                Guardar campaña
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
