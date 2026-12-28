import { useState } from 'react';
import { Plus, Send, Trash2 } from 'lucide-react';
import { askSellerAI } from '../../lib/aiClient';
import { ENGINE_LABELS, INTENT_LABELS } from '../../lib/constants';
import type {
  AIStatusResponse,
  BusinessProfile,
  ChatMessage,
  FAQItem,
  Product,
} from '../../types';

interface AgentViewProps {
  business: BusinessProfile;
  products: Product[];
  faqs: FAQItem[];
  aiStatus: AIStatusResponse;
  onUpdateBusiness: (patch: Partial<BusinessProfile>) => void;
  onSaveFaq: (faq: FAQItem) => void;
  onDeleteFaq: (id: string) => void;
}

export function AgentView({
  business,
  products,
  faqs,
  aiStatus,
  onUpdateBusiness,
  onSaveFaq,
  onDeleteFaq,
}: AgentViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'ag-init',
      sender: 'seller',
      text: business.welcomeMessage,
      timestamp: new Date().toISOString(),
      engineUsed: business.aiProvider === 'gemini' && aiStatus.geminiConfigured ? 'gemini' : 'local',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastWarning, setLastWarning] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [faqQ, setFaqQ] = useState('');
  const [faqA, setFaqA] = useState('');
  const [faqCat, setFaqCat] = useState('General');
  const [savedNotice, setSavedNotice] = useState(false);

  async function handleSend() {
    const clean = input.trim();
    if (!clean || loading) return;
    setErrorMsg(null);
    setLastWarning(null);
    const uMsg: ChatMessage = {
      id: `ag-u-${Date.now()}`,
      sender: 'cliente',
      text: clean,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, uMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);
    try {
      const res = await askSellerAI({
        business,
        products,
        faqs,
        history: nextHistory,
        userMessage: clean,
        contactName: 'Cliente de prueba',
        contactAuthorized: false,
      });
      if (res.warning) setLastWarning(res.warning);
      setMessages((prev) => [
        ...prev,
        {
          id: `ag-s-${Date.now()}`,
          sender: 'seller',
          text: res.reply,
          timestamp: new Date().toISOString(),
          engineUsed: res.engineUsed,
          intent: res.intent,
          secondaryIntents: res.secondaryIntents,
          requiresHuman: res.requiresHuman,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error consultando el motor de IA.');
    } finally {
      setLoading(false);
    }
  }

  function handleAddFaq() {
    if (!faqQ.trim() || !faqA.trim()) return;
    onSaveFaq({
      id: `faq-${Date.now()}`,
      businessId: business.id,
      question: faqQ.trim(),
      answer: faqA.trim(),
      category: faqCat.trim() || 'General',
    });
    setFaqQ('');
    setFaqA('');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Agente vendedor IA — SELLER JAIR
        </h1>
        <p className="mt-1 text-sm text-secondary">
          Prueba respuestas en vivo basadas en tu catálogo oficial, ajusta el manejo de objeciones y
          gestiona la base de preguntas frecuentes.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Live Test Bench */}
        <div className="flex h-[560px] flex-col overflow-hidden rounded-xl border border-hairline bg-surface lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-5 py-3.5">
            <div>
              <div className="text-sm font-semibold text-ink">Consola de pruebas en vivo</div>
              <div className="text-xs text-muted-ink">
                Motor seleccionado: {ENGINE_LABELS[business.aiProvider]}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setMessages([
                  {
                    id: `ag-reset-${Date.now()}`,
                    sender: 'seller',
                    text: business.welcomeMessage,
                    timestamp: new Date().toISOString(),
                  },
                ]);
                setErrorMsg(null);
                setLastWarning(null);
              }}
              className="text-xs font-medium text-muted-ink hover:text-ink cursor-pointer"
            >
              Reiniciar prueba
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto bg-canvas/50 p-5">
            {messages.map((m) => {
              const isSeller = m.sender === 'seller';
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isSeller ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                      isSeller
                        ? 'border border-hairline bg-surface text-ink'
                        : 'bg-[#0F4C81] text-white dark:bg-blue-600'
                    }`}
                  >
                    {m.text}
                  </div>
                  <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-muted-ink">
                    <span>{isSeller ? 'SELLER JAIR' : 'Consulta'}</span>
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
                          {INTENT_LABELS[m.intent] || m.intent.replaceAll('_', ' ')}
                          {m.secondaryIntents && m.secondaryIntents.length > 0
                            ? ` (+ ${m.secondaryIntents
                                .map((si) => INTENT_LABELS[si] || si.replaceAll('_', ' '))
                                .join(', ')})`
                            : ''}
                        </span>
                      </>
                    )}
                    {m.requiresHuman && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-amber-700 dark:text-amber-400">
                          Escalado humano
                        </span>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            {loading && (
              <div className="text-xs text-muted-ink">SELLER JAIR está analizando tu consulta…</div>
            )}
          </div>

          {lastWarning && (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              {lastWarning}
            </div>
          )}
          {errorMsg && (
            <div className="border-t border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-hairline bg-surface p-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Prueba una pregunta sobre precios, objeciones o compra…"
              className="flex-1 rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-[#0F4C81]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#0F4C81] px-4 text-xs font-semibold text-white hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer dark:bg-blue-600"
            >
              <Send className="h-3.5 w-3.5" />
              Probar
            </button>
          </form>
        </div>

        {/* Persona & Guidelines */}
        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-xl border border-hairline bg-surface p-5 space-y-4">
            <h2 className="font-display text-base font-semibold text-ink">
              Personalidad y reglas comerciales
            </h2>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                Mensaje de bienvenida
              </label>
              <textarea
                rows={2}
                value={business.welcomeMessage}
                onChange={(e) => {
                  onUpdateBusiness({ welcomeMessage: e.target.value });
                  setSavedNotice(true);
                  setTimeout(() => setSavedNotice(false), 1800);
                }}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                Guía de tono y comunicación
              </label>
              <textarea
                rows={2}
                value={business.toneGuidelines}
                onChange={(e) => {
                  onUpdateBusiness({ toneGuidelines: e.target.value });
                  setSavedNotice(true);
                  setTimeout(() => setSavedNotice(false), 1800);
                }}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-[#0F4C81]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-secondary">
                Manejo de objeciones
              </label>
              <textarea
                rows={2}
                value={business.objectionGuidelines}
                onChange={(e) => {
                  onUpdateBusiness({ objectionGuidelines: e.target.value });
                  setSavedNotice(true);
                  setTimeout(() => setSavedNotice(false), 1800);
                }}
                className="w-full rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs text-ink outline-none focus:border-[#0F4C81]"
              />
            </div>
            <p className="text-[11px] text-muted-ink">
              {savedNotice
                ? 'Cambios guardados automáticamente en IndexedDB.'
                : 'Regla fija: SELLER JAIR nunca inventa precios, existencias ni confirma pagos sin verificación.'}
            </p>
          </div>
        </div>
      </div>

      {/* FAQs Knowledge Base */}
      <div className="rounded-xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-semibold text-ink">
          Base de preguntas frecuentes ({faqs.length})
        </h2>
        <p className="mt-1 text-xs text-muted-ink">
          Tanto Gemini como el Motor Local utilizan estas respuestas oficiales antes de contestar.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-12">
          <input
            type="text"
            value={faqQ}
            onChange={(e) => setFaqQ(e.target.value)}
            placeholder="Pregunta del cliente"
            className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none md:col-span-4"
          />
          <input
            type="text"
            value={faqA}
            onChange={(e) => setFaqA(e.target.value)}
            placeholder="Respuesta oficial"
            className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none md:col-span-5"
          />
          <input
            type="text"
            value={faqCat}
            onChange={(e) => setFaqCat(e.target.value)}
            placeholder="Categoría"
            className="rounded-lg border border-hairline bg-canvas px-3 py-2 text-sm text-ink outline-none md:col-span-2"
          />
          <button
            type="button"
            onClick={handleAddFaq}
            disabled={!faqQ.trim() || !faqA.trim()}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0F4C81] px-3 py-2 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar
          </button>
        </div>

        <div className="mt-5 divide-y divide-hairline">
          {faqs.map((f) => (
            <div key={f.id} className="flex items-start justify-between gap-4 py-3.5">
              <div>
                <div className="text-sm font-medium text-ink">
                  {f.question}{' '}
                  <span className="text-xs font-normal text-muted-ink">· {f.category}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-secondary">{f.answer}</p>
              </div>
              <button
                type="button"
                onClick={() => onDeleteFaq(f.id)}
                className="rounded p-1 text-muted-ink hover:text-red-600 cursor-pointer"
                aria-label="Eliminar pregunta"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
