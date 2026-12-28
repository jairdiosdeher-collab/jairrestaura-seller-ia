import { useMemo, useState } from 'react';
import {
  Bot,
  CalendarClock,
  DollarSign,
  Plus,
  Search,
  Send,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CHANNEL_LABELS,
  INTENT_LABELS,
  formatMoney,
  formatTime,
} from '../../lib/constants';
import type {
  BusinessProfile,
  ChannelType,
  Conversation,
  ConversationStatus,
  Product,
  WorkspaceState,
} from '../../types';

interface InboxViewProps {
  state: WorkspaceState;
  business: BusinessProfile;
  products: Product[];
  onCreateConversation: (payload: {
    contactName: string;
    phone: string;
    email: string;
    channel: ChannelType;
    initialMessage: string;
    isDemo: boolean;
    consent: boolean;
  }) => Promise<string>;
  onSendMessage: (
    conversationId: string,
    text: string,
    sender: 'cliente' | 'humano',
    autoReply: boolean,
  ) => Promise<void>;
  onUpdateStatus: (conversationId: string, status: ConversationStatus) => void;
  onQuickFollowUp: (conversation: Conversation) => void;
  onQuickSale: (conversation: Conversation) => void;
}

const STATUS_LABELS: Record<ConversationStatus, string> = {
  activa: 'Activa',
  espera: 'En espera',
  humana: 'Atención humana',
  cerrada: 'Cerrada',
};

export function InboxView({
  state,
  business,
  products,
  onCreateConversation,
  onSendMessage,
  onUpdateStatus,
  onQuickFollowUp,
  onQuickSale,
}: InboxViewProps) {
  const conversations = useMemo(
    () =>
      state.conversations
        .filter((c) => c.businessId === business.id)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [state.conversations, business.id],
  );

  const [selectedId, setSelectedId] = useState<string | null>(conversations[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todas' | ConversationStatus>('todas');
  const [channelFilter, setChannelFilter] = useState<'todos' | ChannelType>('todos');

  const [composerText, setComposerText] = useState('');
  const [composerMode, setComposerMode] = useState<'cliente' | 'humano'>('cliente');
  const [autoReply, setAutoReply] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newChannel, setNewChannel] = useState<ChannelType>('simulacion');
  const [newInitialMsg, setNewInitialMsg] = useState('');
  const [newIsDemo, setNewIsDemo] = useState(true);
  const [newConsent, setNewConsent] = useState(true);

  const filtered = conversations.filter((c) => {
    if (statusFilter !== 'todas' && c.status !== statusFilter) return false;
    if (channelFilter !== 'todos' && c.channel !== channelFilter) return false;
    if (
      search.trim() &&
      !c.contactName.toLowerCase().includes(search.toLowerCase()) &&
      !c.messages.some((m) => m.text.toLowerCase().includes(search.toLowerCase()))
    ) {
      return false;
    }
    return true;
  });

  const active =
    conversations.find((c) => c.id === selectedId) ?? filtered[0] ?? null;

  const activeContact = active
    ? state.contacts.find((c) => c.id === active.contactId)
    : undefined;

  async function handleSend() {
    if (!active || !composerText.trim() || sending) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const txt = composerText.trim();
      setComposerText('');
      await onSendMessage(active.id, txt, composerMode, composerMode === 'cliente' && autoReply);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al enviar el mensaje.');
    } finally {
      setSending(false);
    }
  }

  async function handleCreate() {
    if (!newName.trim() || !newInitialMsg.trim()) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const id = await onCreateConversation({
        contactName: newName.trim(),
        phone: newPhone.trim(),
        email: newEmail.trim(),
        channel: newChannel,
        initialMessage: newInitialMsg.trim(),
        isDemo: newIsDemo,
        consent: newConsent,
      });
      setSelectedId(id);
      setShowNewModal(false);
      setNewName('');
      setNewPhone('');
      setNewEmail('');
      setNewInitialMsg('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al crear la conversación.');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
            Centro de conversaciones
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Bandeja unificada con historial, respuestas automáticas de SELLER JAIR y transferencia
            a atención humana.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600"
        >
          <Plus className="h-3.5 w-3.5" />
          Iniciar conversación
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="grid min-h-[600px] grid-cols-1 overflow-hidden rounded-xl border border-hairline bg-surface lg:grid-cols-12">
        {/* Conversation list */}
        <div className="flex flex-col border-b border-hairline lg:col-span-4 lg:border-r lg:border-b-0">
          <div className="space-y-2.5 border-b border-hairline p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-ink" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar cliente o mensaje…"
                className="w-full rounded-lg border border-hairline bg-canvas py-2 pr-3 pl-9 text-xs text-ink outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'todas' | ConversationStatus)}
                className="flex-1 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink outline-none"
              >
                <option value="todas">Todos los estados</option>
                <option value="activa">Activa</option>
                <option value="espera">En espera</option>
                <option value="humana">Atención humana</option>
                <option value="cerrada">Cerrada</option>
              </select>
              <select
                value={channelFilter}
                onChange={(e) => setChannelFilter(e.target.value as 'todos' | ChannelType)}
                className="flex-1 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink outline-none"
              >
                <option value="todos">Todos los canales</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="instagram">Instagram</option>
                <option value="messenger">Messenger</option>
                <option value="web">Web</option>
                <option value="simulacion">Prueba local</option>
              </select>
            </div>
          </div>

          <div className="flex-1 divide-y divide-hairline overflow-y-auto max-h-[500px]">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-ink">
                <p>No hay conversaciones registradas con este filtro.</p>
                <button
                  type="button"
                  onClick={() => setShowNewModal(true)}
                  className="mt-3 text-xs font-semibold text-[#0F4C81] hover:underline cursor-pointer dark:text-blue-400"
                >
                  Crear primera conversación
                </button>
              </div>
            ) : (
              filtered.map((conv) => {
                const lastMsg = conv.messages[conv.messages.length - 1];
                const isSelected = active?.id === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`w-full px-4 py-3.5 text-left transition cursor-pointer ${
                      isSelected ? 'bg-subtle' : 'hover:bg-subtle/50'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate text-sm font-semibold text-ink">
                        {conv.contactName}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-ink">
                        {formatTime(conv.updatedAt)}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs text-secondary">
                      {lastMsg ? lastMsg.text : 'Sin mensajes'}
                    </div>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-ink">
                      <span>{CHANNEL_LABELS[conv.channel] || conv.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          conv.status === 'humana'
                            ? 'font-medium text-amber-700 dark:text-amber-400'
                            : ''
                        }
                      >
                        {STATUS_LABELS[conv.status]}
                      </span>
                      {conv.isDemo && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Prueba</span>
                        </>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active chat thread */}
        <div className="flex flex-col lg:col-span-8">
          {!active ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <p className="text-sm font-medium text-ink">Selecciona o inicia una conversación</p>
              <p className="mt-1 max-w-sm text-xs text-muted-ink">
                Puedes simular una consulta de cliente para probar las automatizaciones de SELLER
                JAIR o responder manualmente como asesor.
              </p>
              <button
                type="button"
                onClick={() => setShowNewModal(true)}
                className="mt-4 rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Iniciar conversación
              </button>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline px-5 py-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-semibold text-ink">{active.contactName}</h2>
                    {active.isDemo && (
                      <span className="text-[11px] text-muted-ink">· Conversación de prueba</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-muted-ink">
                    {CHANNEL_LABELS[active.channel]} · {STATUS_LABELS[active.status]}
                    {activeContact?.phone ? ` · ${activeContact.phone}` : ''}
                    {activeContact?.email ? ` · ${activeContact.email}` : ''}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={active.status}
                    onChange={(e) =>
                      onUpdateStatus(active.id, e.target.value as ConversationStatus)
                    }
                    className="rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs text-ink outline-none"
                    aria-label="Estado de conversación"
                  >
                    <option value="activa">Activa</option>
                    <option value="espera">En espera</option>
                    <option value="humana">Atención humana</option>
                    <option value="cerrada">Cerrada</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => onQuickFollowUp(active)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle whitespace-nowrap cursor-pointer"
                  >
                    <CalendarClock className="h-3.5 w-3.5" />
                    Seguimiento
                  </button>
                  <button
                    type="button"
                    onClick={() => onQuickSale(active)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-canvas px-2.5 py-1.5 text-xs font-medium text-ink hover:bg-subtle whitespace-nowrap cursor-pointer"
                  >
                    <DollarSign className="h-3.5 w-3.5" />
                    Registrar venta
                  </button>
                </div>
              </div>

              {active.status === 'humana' && (
                <div className="border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                  Atención humana marcada localmente en esta bandeja. Aún no se envían
                  notificaciones externas por correo ni WhatsApp.
                </div>
              )}

              <div className="flex-1 space-y-4 overflow-y-auto bg-canvas/50 p-5 max-h-[420px]">
                {active.messages.map((m) => {
                  const isCustomer = m.sender === 'cliente';
                  const isSystem = m.sender === 'sistema';
                  if (isSystem) {
                    return (
                      <div key={m.id} className="text-center text-xs text-muted-ink">
                        {m.text}
                      </div>
                    );
                  }
                  return (
                    <div
                      key={m.id}
                      className={`flex flex-col ${isCustomer ? 'items-start' : 'items-end'}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                          isCustomer
                            ? 'border border-hairline bg-surface text-ink'
                            : m.sender === 'humano'
                              ? 'bg-slate-800 text-white dark:bg-slate-700'
                              : 'bg-[#0F4C81] text-white dark:bg-blue-600'
                        }`}
                      >
                        {m.text}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 px-1 text-[11px] text-muted-ink">
                        <span>
                          {m.sender === 'cliente'
                            ? active.contactName
                            : m.sender === 'humano'
                              ? 'Asesor humano'
                              : 'SELLER JAIR'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatTime(m.timestamp)}</span>
                        {m.engineUsed && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{m.engineUsed}</span>
                          </>
                        )}
                        {m.intent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>
                              intención: {INTENT_LABELS[m.intent] || m.intent.replaceAll('_', ' ')}
                              {m.secondaryIntents && m.secondaryIntents.length > 0
                                ? ` (+ ${m.secondaryIntents
                                    .map((si) => INTENT_LABELS[si] || si.replaceAll('_', ' '))
                                    .join(', ')})`
                                : ''}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                {sending && (
                  <div className="text-xs text-muted-ink">Procesando respuesta…</div>
                )}
              </div>

              <div className="border-t border-hairline bg-surface p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="inline-flex rounded-lg bg-subtle p-0.5">
                    <button
                      type="button"
                      onClick={() => setComposerMode('cliente')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                        composerMode === 'cliente'
                          ? 'bg-surface text-ink shadow-sm'
                          : 'text-muted-ink'
                      }`}
                    >
                      <Bot className="h-3.5 w-3.5" />
                      Simular mensaje cliente
                    </button>
                    <button
                      type="button"
                      onClick={() => setComposerMode('humano')}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                        composerMode === 'humano'
                          ? 'bg-surface text-ink shadow-sm'
                          : 'text-muted-ink'
                      }`}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      Responder como humano
                    </button>
                  </div>

                  {composerMode === 'cliente' && (
                    <label className="inline-flex items-center gap-2 text-secondary cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoReply}
                        onChange={(e) => setAutoReply(e.target.checked)}
                        className="accent-[#0F4C81]"
                      />
                      Auto-responder con SELLER JAIR
                    </label>
                  )}
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSend();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    placeholder={
                      composerMode === 'cliente'
                        ? 'Escribe el mensaje que envía el cliente…'
                        : 'Escribe tu respuesta humana directa…'
                    }
                    className="flex-1 rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-[#0F4C81]"
                  />
                  <button
                    type="submit"
                    disabled={sending || !composerText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer dark:bg-blue-600"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Enviar
                  </button>
                </form>

                {products.length > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-ink">
                    <span>Catálogo disponible:</span>
                    {products.slice(0, 3).map((p) => (
                      <span key={p.id}>
                        {p.name} ({formatMoney(p.price, p.currency)})
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* New Conversation Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-hairline bg-surface p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-ink">
                Iniciar nueva conversación
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg p-1 text-muted-ink hover:bg-subtle cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Nombre del cliente
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. María Gómez"
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-[#0F4C81]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">Teléfono</label>
                  <input
                    type="text"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+57 ..."
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-secondary">Correo</label>
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="opcional"
                    className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">Canal</label>
                <select
                  value={newChannel}
                  onChange={(e) => setNewChannel(e.target.value as ChannelType)}
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none"
                >
                  <option value="simulacion">Prueba local (no afecta métricas reales)</option>
                  <option value="whatsapp">WhatsApp (registro manual)</option>
                  <option value="instagram">Instagram (registro manual)</option>
                  <option value="messenger">Messenger (registro manual)</option>
                  <option value="web">Web</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-secondary">
                  Mensaje inicial del cliente
                </label>
                <textarea
                  rows={3}
                  value={newInitialMsg}
                  onChange={(e) => setNewInitialMsg(e.target.value)}
                  placeholder="Hola, quisiera conocer el precio de..."
                  className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-[#0F4C81]"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={newIsDemo}
                  onChange={(e) => setNewIsDemo(e.target.checked)}
                  className="accent-[#0F4C81]"
                />
                Marcar como prueba (excluir de métricas reales de Dashboard y Niveles)
              </label>
              <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer">
                <input
                  type="checkbox"
                  checked={newConsent}
                  onChange={(e) => setNewConsent(e.target.checked)}
                  className="accent-[#0F4C81]"
                />
                El contacto autoriza su registro en CRM para seguimiento
              </label>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg border border-hairline px-4 py-2 text-xs font-medium text-ink hover:bg-subtle cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={sending || !newName.trim() || !newInitialMsg.trim()}
                className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer"
              >
                Crear y responder
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
