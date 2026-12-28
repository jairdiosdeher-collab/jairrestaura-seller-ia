import { useState } from 'react';
import { Copy, ExternalLink, Plus, Trash2, X } from 'lucide-react';
import { formatDateShort } from '../../lib/constants';
import type { BusinessProfile, Contact, FollowUp, FollowUpStatus } from '../../types';

interface FollowUpsViewProps {
  business: BusinessProfile;
  contacts: Contact[];
  followUps: FollowUp[];
  onSaveFollowUp: (item: FollowUp, isNew: boolean) => void;
  onDeleteFollowUp: (id: string) => void;
}

const REASON_LABELS: Record<FollowUp['reason'], string> = {
  pregunto_no_compro: 'Preguntó y no compró',
  compra_pendiente: 'Compra pendiente',
  recordatorio: 'Recordatorio',
  recuperacion: 'Recuperación de oportunidad',
};

const STATUS_LABELS: Record<FollowUpStatus, string> = {
  pendiente: 'Pendiente',
  enviado: 'Enviado',
  recuperado: 'Recuperado',
  cancelado: 'Cancelado',
};

export function FollowUpsView({
  business,
  contacts,
  followUps,
  onSaveFollowUp,
  onDeleteFollowUp,
}: FollowUpsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'todos' | FollowUpStatus>('todos');
  const [showModal, setShowModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [contactId, setContactId] = useState(contacts[0]?.id ?? '');
  const [reason, setReason] = useState<FollowUp['reason']>('pregunto_no_compro');
  const [scheduledFor, setScheduledFor] = useState(
    new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  );
  const [messageDraft, setMessageDraft] = useState(
    'Hola {{nombre}}, ¿pudiste revisar la información que te enviamos de {{negocio}}? Quedamos atentos para resolver cualquier duda sin compromiso.',
  );

  const filtered = followUps
    .filter((f) => (statusFilter === 'todos' ? true : f.status === statusFilter))
    .sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));

  function handleCreate() {
    const contact = contacts.find((c) => c.id === contactId);
    if (!contact) return;
    const personalized = messageDraft
      .replaceAll('{{nombre}}', contact.name)
      .replaceAll('{{negocio}}', business.name);
    onSaveFollowUp(
      {
        id: `fu-${Date.now()}`,
        businessId: business.id,
        contactId: contact.id,
        contactName: contact.name,
        conversationId: null,
        productId: null,
        reason,
        scheduledFor: new Date(scheduledFor).toISOString(),
        messageDraft: personalized,
        status: 'pendiente',
        authorized: contact.consent,
        createdAt: new Date().toISOString(),
      },
      true,
    );
    setShowModal(false);
  }

  function handleCopy(f: FollowUp) {
    navigator.clipboard?.writeText(f.messageDraft).catch(() => {});
    setCopiedId(f.id);
    setTimeout(() => setCopiedId(null), 1600);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Seguimiento automático
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Organiza recordatorios y mensajes autorizados para recuperar clientes interesados y
            compras pendientes.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setContactId(contacts[0]?.id ?? '');
            setShowModal(true);
          }}
          disabled={contacts.length === 0}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] disabled:opacity-40 whitespace-nowrap cursor-pointer dark:bg-blue-600"
        >
          <Plus className="h-3.5 w-3.5" />
          Programar seguimiento
        </button>
      </div>

      {/* Interactive segmented filter */}
      <div className="inline-flex flex-wrap gap-1 rounded-lg bg-subtle p-1">
        {(['todos', 'pendiente', 'enviado', 'recuperado', 'cancelado'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer whitespace-nowrap ${
              statusFilter === s
                ? 'bg-surface text-ink shadow-sm'
                : 'text-muted-ink hover:text-ink'
            }`}
          >
            {s === 'todos' ? 'Todos' : STATUS_LABELS[s]}
          </button>
        ))}
      </div>

      {contacts.length === 0 && (
        <div className="rounded-xl border border-hairline bg-surface p-6 text-sm text-secondary">
          Para programar seguimientos primero debes registrar contactos autorizados en el{' '}
          <span className="font-semibold text-ink">CRM inteligente</span> o iniciar una conversación
          en el Centro de conversaciones.
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-10 text-center text-sm text-muted-ink">
          No hay seguimientos en esta vista.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((f) => {
            const contact = contacts.find((c) => c.id === f.contactId);
            const cleanPhone = (contact?.phone || '').replace(/[^\d]/g, '');
            const waUrl =
              cleanPhone && f.authorized
                ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(f.messageDraft)}`
                : null;
            return (
              <div
                key={f.id}
                className="rounded-xl border border-hairline bg-surface p-5"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-semibold text-ink">{f.contactName}</span>
                      <span className="text-xs text-muted-ink">· {REASON_LABELS[f.reason]}</span>
                      <span className="text-xs text-muted-ink font-mono tabular-nums">
                        · {formatDateShort(f.scheduledFor)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-secondary">{f.messageDraft}</p>
                    <div className="mt-2 text-xs text-muted-ink">
                      Autorización:{' '}
                      <span
                        className={
                          f.authorized
                            ? 'font-medium text-teal-700 dark:text-teal-400'
                            : 'font-medium text-amber-700 dark:text-amber-400'
                        }
                      >
                        {f.authorized ? 'Consentimiento verificado' : 'Requiere consentimiento previo'}
                      </span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <select
                      value={f.status}
                      onChange={(e) =>
                        onSaveFollowUp({ ...f, status: e.target.value as FollowUpStatus }, false)
                      }
                      className="rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink outline-none"
                    >
                      {Object.entries(STATUS_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => handleCopy(f)}
                      className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedId === f.id ? 'Copiado' : 'Copiar'}
                    </button>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-teal-700 hover:bg-subtle dark:text-teal-400"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Abrir WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onDeleteFollowUp(f.id)}
                      className="rounded p-1.5 text-muted-ink hover:text-red-600 cursor-pointer"
                      aria-label="Eliminar seguimiento"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">
                Programar seguimiento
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
                <label className="mb-1 block text-xs font-medium text-secondary">Contacto</label>
                <select
                  value={contactId}
                  onChange={(e) => setContactId(e.target.value)}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                >
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.consent ? '(autorizado)' : '(sin consentimiento)'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">Motivo</label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value as FollowUp['reason'])}
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
                  >
                    {Object.entries(REASON_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">Fecha</label>
                  <input
                    type="date"
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Borrador del mensaje
                </label>
                <textarea
                  rows={3}
                  value={messageDraft}
                  onChange={(e) => setMessageDraft(e.target.value)}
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
                disabled={!contactId || !messageDraft.trim()}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer"
              >
                Guardar seguimiento
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
