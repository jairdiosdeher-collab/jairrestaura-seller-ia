import { useState } from 'react';
import { Download, Plus, Search, Trash2, X } from 'lucide-react';
import {
  CHANNEL_LABELS,
  formatDateShort,
  formatMoney,
  LEAD_STATUS_LABELS,
} from '../../lib/constants';
import { exportCsvFile } from '../../lib/db';
import type { BusinessProfile, ChannelType, Contact, LeadStatus } from '../../types';

interface CRMViewProps {
  business: BusinessProfile;
  contacts: Contact[];
  onSaveContact: (contact: Contact, isNew: boolean) => void;
  onDeleteContact: (id: string) => void;
}

export function CRMView({ business, contacts, onSaveContact, onDeleteContact }: CRMViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | LeadStatus>('todos');
  const [consentFilter, setConsentFilter] = useState<'todos' | 'si' | 'no'>('todos');
  const [editing, setEditing] = useState<Contact | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [interestsDraft, setInterestsDraft] = useState('');

  const filtered = contacts.filter((c) => {
    if (statusFilter !== 'todos' && c.status !== statusFilter) return false;
    if (consentFilter === 'si' && !c.consent) return false;
    if (consentFilter === 'no' && c.consent) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const hay = `${c.name} ${c.phone} ${c.email} ${c.interests.join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  function openNew() {
    const now = new Date().toISOString();
    setIsNew(true);
    setInterestsDraft('');
    setEditing({
      id: `cnt-${Date.now()}`,
      businessId: business.id,
      name: '',
      phone: '',
      email: '',
      origin: 'whatsapp',
      interests: [],
      status: 'nuevo',
      consent: false,
      consentSource: 'Registro manual en CRM',
      consentDate: null,
      notes: '',
      nextFollowUpAt: null,
      totalPurchased: 0,
      purchaseCount: 0,
      createdAt: now,
      updatedAt: now,
    });
  }

  function openEdit(c: Contact) {
    setIsNew(false);
    setInterestsDraft(c.interests.join(', '));
    setEditing({ ...c });
  }

  function handleSave() {
    if (!editing || !editing.name.trim()) return;
    const now = new Date().toISOString();
    onSaveContact(
      {
        ...editing,
        name: editing.name.trim(),
        interests: interestsDraft
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        consentDate: editing.consent ? editing.consentDate || now : null,
        updatedAt: now,
      },
      isNew,
    );
    setEditing(null);
  }

  function handleExportCsv() {
    exportCsvFile(
      [
        'Nombre',
        'Teléfono',
        'Correo',
        'Origen',
        'Estado',
        'Consentimiento',
        'Intereses',
        'Compras',
        'Total Comprado',
        'Próximo seguimiento',
      ],
      filtered.map((c) => [
        c.name,
        c.phone,
        c.email,
        CHANNEL_LABELS[c.origin] || c.origin,
        LEAD_STATUS_LABELS[c.status] || c.status,
        c.consent ? 'Sí' : 'No',
        c.interests.join('; '),
        c.purchaseCount,
        c.totalPurchased,
        c.nextFollowUpAt || '',
      ]),
      `crm-${business.name.toLowerCase().replace(/\s+/g, '-')}.csv`,
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            CRM inteligente
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Administra contactos, origen, intereses, consentimiento explícito, historial de compras y
            próximos seguimientos.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-xs font-medium text-ink transition hover:bg-subtle disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={openNew}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo contacto
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-hairline bg-surface p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-ink" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, teléfono, correo o interés…"
            className="w-full rounded-lg border border-hairline bg-canvas py-2 pr-3 pl-9 text-sm text-ink outline-none focus:border-[#0F4C81]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'todos' | LeadStatus)}
          className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
        >
          <option value="todos">Todos los estados</option>
          {Object.entries(LEAD_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={consentFilter}
          onChange={(e) => setConsentFilter(e.target.value as 'todos' | 'si' | 'no')}
          className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none"
        >
          <option value="todos">Consentimiento: todos</option>
          <option value="si">Solo con consentimiento</option>
          <option value="no">Sin consentimiento</option>
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-ink">No hay contactos registrados todavía</p>
            <p className="mt-1 text-xs text-muted-ink">
              Agrega tu primer cliente potencial manualmente o usa el formulario de contacto de la
              página principal.
            </p>
            <button
              type="button"
              onClick={openNew}
              className="mt-4 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Agregar primer contacto
            </button>
          </div>
        ) : (
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-hairline bg-canvas text-xs font-semibold text-secondary">
              <tr>
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Contacto</th>
                <th className="px-4 py-3">Origen</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Consentimiento</th>
                <th className="px-4 py-3 text-right">Compras</th>
                <th className="px-4 py-3">Seguimiento</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-subtle/40">
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink">{c.name}</div>
                    {c.interests.length > 0 && (
                      <div className="text-xs text-muted-ink">{c.interests.join(' · ')}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-secondary">
                    <div>{c.phone || '—'}</div>
                    <div className="text-muted-ink">{c.email || '—'}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-secondary">
                    {CHANNEL_LABELS[c.origin] || c.origin}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-ink">
                    {LEAD_STATUS_LABELS[c.status] || c.status}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span
                      className={
                        c.consent
                          ? 'font-medium text-teal-700 dark:text-teal-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }
                    >
                      {c.consent ? 'Autorizado' : 'Pendiente'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-ink">
                    {c.purchaseCount} · {formatMoney(c.totalPurchased, business.currency)}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-secondary">
                    {formatDateShort(c.nextFollowUpAt)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="text-xs font-medium text-[#0F4C81] hover:underline cursor-pointer dark:text-blue-400"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteContact(c.id)}
                        className="rounded p-1 text-muted-ink hover:text-red-600 cursor-pointer"
                        aria-label={`Eliminar ${c.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit / Create Contact Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">
                {isNew ? 'Registrar contacto' : 'Editar contacto'}
              </h3>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg p-1 text-muted-ink hover:bg-subtle cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">Nombre</label>
                <input
                  type="text"
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-[#0F4C81]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">Teléfono</label>
                <input
                  type="text"
                  value={editing.phone}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">Correo</label>
                <input
                  type="email"
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">Origen</label>
                <select
                  value={editing.origin}
                  onChange={(e) =>
                    setEditing({ ...editing, origin: e.target.value as ChannelType })
                  }
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                >
                  {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Estado comercial
                </label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as LeadStatus })
                  }
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                >
                  {Object.entries(LEAD_STATUS_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Intereses (separados por coma)
                </label>
                <input
                  type="text"
                  value={interestsDraft}
                  onChange={(e) => setInterestsDraft(e.target.value)}
                  placeholder="Diagnóstico, Guía IA, Automatización"
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Próximo seguimiento
                </label>
                <input
                  type="date"
                  value={editing.nextFollowUpAt ? editing.nextFollowUpAt.slice(0, 10) : ''}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      nextFollowUpAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                    })
                  }
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-secondary">Notas</label>
                <textarea
                  rows={2}
                  value={editing.notes}
                  onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                />
              </div>
              <label className="flex items-start gap-2 text-xs text-secondary sm:col-span-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.consent}
                  onChange={(e) => setEditing({ ...editing, consent: e.target.checked })}
                  className="mt-0.5 accent-[#0F4C81]"
                />
                <span>
                  El cliente otorgó consentimiento explícito para recibir comunicaciones y
                  seguimientos comerciales.
                </span>
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-hairline px-4 py-2 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={!editing.name.trim()}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer"
              >
                Guardar contacto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
