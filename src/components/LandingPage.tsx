import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Menu,
  Moon,
  Send,
  Sun,
  X,
} from 'lucide-react';
import { ASSETS, INTEGRATIONS_LIST } from '../lib/constants';
import { askSellerAI } from '../lib/aiClient';
import type { BusinessProfile, ChatMessage, FAQItem, Product } from '../types';
import { SafeImage } from './SafeImage';

interface LandingPageProps {
  business: BusinessProfile;
  products: Product[];
  faqs: FAQItem[];
  darkMode: boolean;
  onToggleDark: () => void;
  onEnterWorkspace: (targetTab?: string) => void;
  onCreateLead: (payload: {
    name: string;
    phone: string;
    email: string;
    interest: string;
    consent: boolean;
  }) => void;
}

const DEMO_QUICK_PROMPTS = [
  '¿Qué productos o servicios ofrecen?',
  '¿Cuánto cuesta la Sesión de Diagnóstico Comercial?',
  'Me parece algo costoso, ¿cómo sé si me sirve?',
  'Quiero hablar con un asesor humano',
];

const LANDING_FAQS = [
  {
    q: '¿Necesito pagar una suscripción obligatoria o una clave de pago para empezar?',
    a: 'No. JAIRRESTAURA SELLER IA inicia en Cuenta gratuita con almacenamiento local en tu navegador (IndexedDB) y un Motor Local gratuito basado en tu catálogo y preguntas frecuentes. Cuando configures Gemini o un motor propio en servidor, podrás cambiar desde Configuración.',
  },
  {
    q: '¿El asistente inventa precios o confirma ventas falsas?',
    a: 'No. SELLER JAIR está diseñado para consultar únicamente los productos, precios, existencias y preguntas frecuentes que tú hayas registrado. Tampoco confirma pagos automáticamente ni registra ventas sin verificación humana.',
  },
  {
    q: '¿WhatsApp, Instagram y Messenger ya se conectan solos?',
    a: 'No simulamos conexiones inexistentes. El endpoint /api/webhooks/incoming está preparado para Express y Vercel Functions, exige WEBHOOK_SECRET para aceptar eventos y cada canal externo aparece claramente como "Requiere configuración" o "En desarrollo" hasta vincular credenciales oficiales de Meta o proveedores externos.',
  },
  {
    q: '¿Cómo se protege la privacidad y el consentimiento de mis clientes?',
    a: 'Cada contacto registra su estado de consentimiento explícito, origen y fecha. El constructor de campañas excluye automáticamente a contactos sin consentimiento y puedes exportar o respaldar todos tus datos en JSON o CSV.',
  },
  {
    q: '¿Puedo instalar la plataforma en mi celular?',
    a: 'Sí. Es una aplicación web progresiva (PWA) adaptable a computadores y celulares, con soporte de caché local para consultar tu información incluso sin conexión.',
  },
];

export function LandingPage({
  business,
  products,
  faqs,
  darkMode,
  onToggleDark,
  onEnterWorkspace,
  onCreateLead,
}: LandingPageProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  // Live Interactive Demo State (explicitly labeled as interactive demonstration)
  const [demoMessages, setDemoMessages] = useState<ChatMessage[]>([
    {
      id: 'demo-welcome',
      sender: 'seller',
      text: `Hola, soy SELLER JAIR, asistente comercial de ${business.name}. Esta es una demostración interactiva conectada a tu catálogo actual. Pregúntame por precios, servicios o escribe si deseas hablar con un asesor.`,
      timestamp: new Date().toISOString(),
      engineUsed: 'local',
    },
  ]);
  const [demoInput, setDemoInput] = useState('');
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoWarning, setDemoWarning] = useState<string | null>(null);

  // Contact Form State
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadInterest, setLeadInterest] = useState('');
  const [leadConsent, setLeadConsent] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSuccess, setLeadSuccess] = useState(false);

  async function sendDemoMessage(text: string) {
    const clean = text.trim();
    if (!clean || demoLoading) return;
    setDemoError(null);
    const userMsg: ChatMessage = {
      id: `demo-u-${Date.now()}`,
      sender: 'cliente',
      text: clean,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...demoMessages, userMsg];
    setDemoMessages(nextHistory);
    setDemoInput('');
    setDemoLoading(true);
    try {
      const res = await askSellerAI({
        business: { ...business, aiProvider: 'auto' },
        products,
        faqs,
        history: nextHistory,
        userMessage: clean,
        contactName: 'Visitante',
        contactAuthorized: false,
      });
      setDemoWarning(res.warning ?? null);
      setDemoMessages((prev) => [
        ...prev,
        {
          id: `demo-s-${Date.now()}`,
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
      setDemoError(
        err instanceof Error ? err.message : 'No fue posible consultar al asistente en este momento.',
      );
    } finally {
      setDemoLoading(false);
    }
  }

  function handleLeadSubmit(e: FormEvent) {
    e.preventDefault();
    setLeadError(null);
    if (!leadName.trim()) {
      setLeadError('Ingresa tu nombre completo.');
      return;
    }
    if (!leadEmail.trim() && !leadPhone.trim()) {
      setLeadError('Ingresa al menos un correo electrónico o número de teléfono.');
      return;
    }
    if (leadEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail.trim())) {
      setLeadError('El correo electrónico no tiene un formato válido.');
      return;
    }
    if (!leadConsent) {
      setLeadError('Debes autorizar el registro de tus datos para recibir seguimiento.');
      return;
    }
    onCreateLead({
      name: leadName.trim(),
      phone: leadPhone.trim(),
      email: leadEmail.trim(),
      interest: leadInterest.trim() || 'Implementación JAIRRESTAURA SELLER IA',
      consent: true,
    });
    setLeadSuccess(true);
    setLeadName('');
    setLeadPhone('');
    setLeadEmail('');
    setLeadInterest('');
    setLeadConsent(false);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Top Bar Contract: exactly 3 zones (Wordmark — 4 concise links — 1 primary CTA) */}
      <header className="sticky top-0 z-40 border-b border-hairline bg-surface/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-4 sm:px-6">
          <a
            href="#inicio"
            className="font-display text-base font-bold tracking-tight text-ink whitespace-nowrap shrink-0"
          >
            JAIRRESTAURA SELLER IA
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-secondary">
            <a href="#funciones" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Funciones
            </a>
            <a href="#como-funciona" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Cómo funciona
            </a>
            <a href="#niveles" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Niveles
            </a>
            <a href="#preguntas" className="hover:text-ink transition-colors whitespace-nowrap shrink-0">
              Preguntas
            </a>
          </nav>

          <div className="hidden md:flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onEnterWorkspace('dashboard')}
              className="rounded-lg bg-[#0F4C81] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Activar asistente
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-secondary hover:bg-subtle md:hidden cursor-pointer"
            aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-hairline bg-surface px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-secondary">
              <a href="#funciones" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Funciones
              </a>
              <a href="#como-funciona" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Cómo funciona
              </a>
              <a href="#niveles" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Niveles
              </a>
              <a href="#preguntas" onClick={() => setMobileMenuOpen(false)} className="py-1.5">
                Preguntas
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onEnterWorkspace('dashboard');
                }}
                className="mt-2 w-full rounded-lg bg-[#0F4C81] px-4 py-2.5 text-center text-sm font-semibold text-white cursor-pointer"
              >
                ACTIVAR MI ASISTENTE IA
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* 1. Hero Principal */}
        <section id="inicio" className="mx-auto max-w-[1200px] px-4 pt-14 pb-16 sm:px-6 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 items-stretch gap-12 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-xs font-medium text-muted-ink">
                Deja de trabajar para tu negocio. Haz que tu negocio trabaje contigo.
              </p>
              <h1 className="text-balance mt-4 font-display text-[clamp(2.2rem,4vw,3.45rem)] font-bold leading-[1.08] tracking-tight text-ink">
                Tu negocio merece trabajar incluso cuando tú descansas.
              </h1>
              <p className="mt-5 text-lg font-medium text-[#0F4C81] dark:text-blue-400">
                Un asistente inteligente. Cientos de tareas menos.
              </p>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-secondary">
                Mientras tú trabajas, descansas o compartes con tu familia, JAIRRESTAURA SELLER IA
                ayuda a responder, organizar, atender y dar seguimiento a tus clientes. Tu negocio
                no tiene que detenerse cuando tú te desconectas.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('dashboard')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0F4C81] px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-[#0A3962] whitespace-nowrap cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  ACTIVAR MI ASISTENTE IA
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#demostracion"
                  className="inline-flex items-center rounded-lg border border-hairline bg-surface px-5 py-3.5 text-sm font-medium text-ink transition hover:bg-subtle whitespace-nowrap"
                >
                  Probar demostración
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-ink">
                <span>Asistente en línea</span>
                <span aria-hidden="true">·</span>
                <span>CRM y catálogo locales</span>
                <span aria-hidden="true">·</span>
                <span>Inicio gratuito en navegador</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full overflow-hidden rounded-xl border border-hairline bg-surface">
                <SafeImage
                  src={ASSETS.hero}
                  alt="Espacio ejecutivo moderno operando con JAIRRESTAURA SELLER IA"
                  className="h-full min-h-[280px] w-full lg:min-h-[420px]"
                  fallbackLabel="JAIRRESTAURA SELLER IA"
                />
              </div>
            </div>
          </div>

          {/* 4-column summary strip below split hero */}
          <div className="mt-12 grid grid-cols-2 gap-6 border-t border-hairline pt-8 lg:grid-cols-4">
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-ink">En línea</div>
              <div className="mt-1 text-sm text-secondary">Demo web; canales externos requieren API</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-ink">9 módulos</div>
              <div className="mt-1 text-sm text-secondary">CRM, catálogo y analítica local</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-ink">6 niveles</div>
              <div className="mt-1 text-sm text-secondary">Basados en tus registros locales</div>
            </div>
            <div>
              <div className="font-mono text-2xl font-semibold tabular-nums text-ink">0 USD</div>
              <div className="mt-1 text-sm text-secondary">Cuenta gratuita sin claves de pago obligatorias</div>
            </div>
          </div>
        </section>

        {/* 2. Demostración visual interactiva del asistente vendiendo */}
        <section id="demostracion" className="border-y border-hairline bg-surface py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                  Demostración interactiva
                </p>
                <h2 className="text-balance mt-2 font-display text-3xl font-bold tracking-tight text-ink">
                  Conversa con SELLER JAIR ahora mismo
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-secondary">
                  Prueba cómo el asistente responde con los precios y productos reales de tu
                  catálogo inicial, maneja objeciones con respeto y solicita autorización antes de
                  registrar datos o pasar la conversación a atención humana.
                </p>
                <p className="mt-3 text-xs text-muted-ink">
                  Nota: esta vista es una prueba interactiva. No registra ventas reales ni envía
                  mensajes externos a WhatsApp.
                </p>

                <div className="mt-6 space-y-2">
                  <div className="text-xs font-medium text-muted-ink">Preguntas rápidas de prueba</div>
                  <div className="flex flex-col items-start gap-2">
                    {DEMO_QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => sendDemoMessage(prompt)}
                        className="rounded-lg border border-hairline bg-canvas px-3.5 py-2 text-left text-xs font-medium text-ink transition hover:bg-subtle cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="flex h-[460px] flex-col overflow-hidden rounded-xl border border-hairline bg-canvas">
                  <div className="flex items-center justify-between border-b border-hairline bg-surface px-5 py-3.5">
                    <div>
                      <div className="text-sm font-semibold text-ink">SELLER JAIR</div>
                      <div className="text-xs text-muted-ink">
                        Demostración interactiva · Catálogo oficial
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace('agent')}
                      className="text-xs font-medium text-[#0F4C81] hover:underline cursor-pointer dark:text-blue-400"
                    >
                      Abrir consola completa
                    </button>
                  </div>

                  <div className="flex-1 space-y-4 overflow-y-auto p-5">
                    {demoMessages.map((msg) => {
                      const isSeller = msg.sender === 'seller';
                      return (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${isSeller ? 'items-start' : 'items-end'}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                              isSeller
                                ? 'border border-hairline bg-surface text-ink'
                                : 'bg-[#0F4C81] text-white dark:bg-blue-600'
                            }`}
                          >
                            {msg.text}
                          </div>
                          <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-muted-ink">
                            <span>{isSeller ? 'SELLER JAIR' : 'Cliente'}</span>
                            {msg.engineUsed && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>
                                  {msg.engineUsed === 'gemini'
                                    ? 'Motor Gemini'
                                    : msg.engineUsed === 'ollama'
                                      ? 'Motor Ollama'
                                      : msg.engineUsed === 'koboldcpp'
                                        ? 'Motor KoboldCpp'
                                        : msg.engineUsed === 'custom'
                                          ? 'API compatible'
                                          : 'Motor Local'}
                                </span>
                              </>
                            )}
                            {msg.requiresHuman && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-amber-700 dark:text-amber-400">
                                  Requiere asesor humano
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {demoLoading && (
                      <div className="text-xs text-muted-ink">SELLER JAIR está consultando el catálogo…</div>
                    )}
                    {demoWarning && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                        {demoWarning}
                      </div>
                    )}
                    {demoError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                        {demoError}
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendDemoMessage(demoInput);
                    }}
                    className="flex items-center gap-2 border-t border-hairline bg-surface p-3"
                  >
                    <input
                      type="text"
                      value={demoInput}
                      onChange={(e) => setDemoInput(e.target.value)}
                      placeholder="Escribe una consulta como cliente…"
                      className="flex-1 rounded-lg border border-hairline bg-canvas px-3.5 py-2.5 text-sm text-ink outline-none focus:border-[#0F4C81]"
                    />
                    <button
                      type="submit"
                      disabled={demoLoading || !demoInput.trim()}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#0F4C81] text-white transition hover:bg-[#0A3962] disabled:opacity-40 cursor-pointer dark:bg-blue-600"
                      aria-label="Enviar mensaje"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. El problema de depender de respuestas manuales */}
        <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-muted-ink">El problema operativo</p>
            <h2 className="text-balance mt-2 font-display text-3xl font-bold tracking-tight text-ink">
              Cuando todo depende de responder manualmente, cada pausa cuesta oportunidades
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 border-t border-hairline pt-8 md:grid-cols-3">
            <div>
              <div className="font-mono text-xs text-muted-ink">01</div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                Mensajes sin respuesta a tiempo
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Los interesados escriben fuera de horario o mientras estás atendiendo a otros
                clientes. Cuando respondes horas después, muchos ya resolvieron en otro lugar.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs text-muted-ink">02</div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                Seguimientos olvidados en el chat
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Quienes pidieron precio o quedaron de confirmar la compra se pierden entre decenas
                de conversaciones sin estado ni recordatorio.
              </p>
            </div>
            <div>
              <div className="font-mono text-xs text-muted-ink">03</div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                Desgaste administrativo repetitivo
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Repetir los mismos precios, requisitos y enlaces consume el tiempo que necesitas
                para liderar, crear, descansar o servir a tu comunidad.
              </p>
            </div>
          </div>
        </section>

        {/* 4. Cómo funciona */}
        <section id="como-funciona" className="border-y border-hairline bg-surface py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">Cómo funciona</p>
              <h2 className="text-balance mt-2 font-display text-3xl font-bold tracking-tight text-ink">
                Orden comercial en cuatro pasos claros
              </h2>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  step: '01. Carga tu catálogo real',
                  desc: 'Registra productos, servicios, precios, existencias, enlaces y preguntas frecuentes oficiales.',
                },
                {
                  step: '02. Configura a SELLER JAIR',
                  desc: 'Define el tono, manejo de objeciones y elige entre Gemini o Motor Local gratuito.',
                },
                {
                  step: '03. Activa tus reglas',
                  desc: 'Decide cuándo responder, registrar prospectos, programar seguimiento o escalar a atención humana.',
                },
                {
                  step: '04. Mide resultados reales',
                  desc: 'Revisa conversaciones, seguimientos, ventas confirmadas y desbloquea niveles con datos verificables.',
                },
              ].map((item) => (
                <div key={item.step} className="rounded-xl border border-hairline bg-canvas p-6">
                  <h3 className="font-display text-base font-semibold text-ink">{item.step}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-secondary">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Seis funciones principales (Bento asimétrico) */}
        <section id="funciones" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-muted-ink">Capacidades de la plataforma</p>
            <h2 className="text-balance mt-2 font-display text-3xl font-bold tracking-tight text-ink">
              Seis funciones principales para sostener tu atención comercial
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-hairline bg-surface p-6 md:col-span-2">
              <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                01. Asistente vendedor IA
              </div>
              <h3 className="mt-2 font-display text-xl font-semibold text-ink">
                SELLER JAIR responde con fidelidad estricta a tu catálogo
              </h3>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-secondary">
                Comprende consultas en español natural, identifica intención de compra, responde
                objeciones con empatía y deriva al propietario cuando detecta una solicitud humana o
                una pregunta fuera de tu base oficial.
              </p>
            </div>

            <div className="rounded-xl border border-hairline bg-surface p-6">
              <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                02. Centro de conversaciones
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                Bandeja unificada con control humano
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Gestiona historial, estado de cada chat y toma el control manual en cualquier
                momento.
              </p>
            </div>

            <div className="rounded-xl border border-hairline bg-surface p-6">
              <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                03. CRM inteligente
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                Contactos organizados con consentimiento
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Registra origen, intereses, historial de compras, próximo seguimiento y
                autorización de comunicaciones.
              </p>
            </div>

            <div className="rounded-xl border border-hairline bg-surface p-6">
              <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                04. Cola de seguimiento
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                Recuperación ordenada de oportunidades
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Recordatorios y borradores locales con enlace manual wa.me. El envío automático
                externo requiere conectar APIs oficiales.
              </p>
            </div>

            <div className="rounded-xl border border-hairline bg-surface p-6">
              <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                05. Catálogo y promociones
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold text-ink">
                Fuente única de precios y disponibilidad
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-secondary">
                Administra productos, servicios, fotografías, promociones y enlaces oficiales de
                compra.
              </p>
            </div>

            <div className="rounded-xl border border-hairline bg-surface p-6 md:col-span-3">
              <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
                <div className="max-w-2xl">
                  <div className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                    06. Reglas locales, borradores y analítica
                  </div>
                  <h3 className="mt-2 font-display text-xl font-semibold text-ink">
                    Reglas configurables en tu espacio local, con informes sobre tus registros
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-secondary">
                    Crea reglas internas del tipo «Cuando alguien pregunta por un producto → SELLER
                    presenta información», arma borradores segmentados respetando el consentimiento
                    y consulta tu actividad diaria, semanal o mensual local.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onEnterWorkspace('automations')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-hairline bg-canvas px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-subtle whitespace-nowrap cursor-pointer"
                >
                  Explorar reglas
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* 6. Comparación Antes y Después */}
        <section className="border-y border-hairline bg-surface py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink">
              Antes y después de ordenar tu operación comercial
            </h2>

            <div className="mt-8 overflow-x-auto rounded-xl border border-hairline">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-hairline bg-canvas text-xs font-semibold text-secondary">
                  <tr>
                    <th className="px-5 py-3.5">Proceso</th>
                    <th className="px-5 py-3.5">Atención manual</th>
                    <th className="px-5 py-3.5">Con JAIRRESTAURA SELLER IA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-surface">
                  {[
                    ['Primer contacto', 'Depende de disponibilidad del dueño', 'Respuesta asistida en línea (canales externos 24/7 requieren API)'],
                    ['Registro de interesados', 'Notas sueltas o chats perdidos', 'CRM local organizado con origen, estado y consentimiento'],
                    ['Seguimiento comercial', 'Se olvida por falta de tiempo', 'Cola local de recordatorios y borradores (envío manual o API futura)'],
                    ['Control de precios', 'Riesgo de errores al copiar y pegar', 'Consulta directa al catálogo comercial actualizado'],
                    ['Intervención humana', 'El dueño debe leer todo por igual', 'Marca el chat como Atención humana en bandeja (sin alertas externas aún)'],
                    ['Informes de gestión', 'Sin cifras consolidadas', 'Indicadores locales sobre datos ingresados, exportables a CSV/JSON'],
                  ].map(([area, before, after]) => (
                    <tr key={area}>
                      <td className="px-5 py-4 font-medium text-ink">{area}</td>
                      <td className="px-5 py-4 text-muted-ink">{before}</td>
                      <td className="px-5 py-4 text-ink">{after}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* 7. Integraciones (estado honesto) */}
        <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-muted-ink">Ecosistema e integraciones</p>
              <h2 className="text-balance mt-2 font-display text-3xl font-bold tracking-tight text-ink">
                Arquitectura modular con total transparencia de conexión
              </h2>
              <p className="mt-3 text-sm text-secondary">
                No simulamos conexiones reales. Aquí ves exactamente qué está activo hoy, qué
                requiere tus credenciales externas y qué está en desarrollo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onEnterWorkspace('integrations')}
              className="text-sm font-medium text-[#0F4C81] hover:underline whitespace-nowrap cursor-pointer dark:text-blue-400"
            >
              Ver configuración técnica
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {INTEGRATIONS_LIST.map((item) => {
              const statusLabel =
                item.status === 'conectada'
                  ? 'Conectada'
                  : item.status === 'requiere_configuracion'
                    ? 'Requiere configuración'
                    : 'En desarrollo';
              const statusClass =
                item.status === 'conectada'
                  ? 'text-teal-700 dark:text-teal-400'
                  : item.status === 'requiere_configuracion'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-muted-ink';
              return (
                <div key={item.id} className="rounded-xl border border-hairline bg-surface p-5">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-sm font-semibold text-ink">{item.name}</h3>
                    <span className={`text-xs font-medium whitespace-nowrap ${statusClass}`}>
                      {statusLabel}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-secondary">{item.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 8. Casos de uso */}
        <section className="border-y border-hairline bg-surface py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <h2 className="font-display text-3xl font-bold tracking-tight text-ink">
              Diseñado para negocios y organizaciones reales
            </h2>
            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-5">
              {[
                { title: 'Emprendedores', desc: 'Atiende consultas mientras produces, empacas o gestionas entregas.' },
                { title: 'Profesionales', desc: 'Psicólogos, consultores y coaches que organizan agendas y diagnósticos.' },
                { title: 'Iglesias', desc: 'Informa horarios, eventos, consejerías y canales de contacto con respeto.' },
                { title: 'Pequeñas empresas', desc: 'Centraliza leads de varios canales y da seguimiento al equipo comercial.' },
                { title: 'Negocios digitales', desc: 'Presenta cursos, mentorías y productos con precios claros en línea.' },
              ].map((u) => (
                <div key={u.title} className="border-t border-hairline pt-4">
                  <h3 className="font-display text-base font-semibold text-ink">{u.title}</h3>
                  <p className="mt-2 text-sm text-secondary">{u.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 9. Niveles de crecimiento */}
        <section id="niveles" className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-muted-ink">Sistema de crecimiento</p>
            <h2 className="text-balance mt-2 font-display text-3xl font-bold tracking-tight text-ink">
              Seis niveles basados en los registros reales que ingreses localmente
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['JUNIOR', 'Primeras ventas y primeros clientes'],
              ['MEDIUM', 'Organización y seguimiento'],
              ['SENIOR', 'Automatización de procesos'],
              ['PRO', 'Optimización y crecimiento'],
              ['LEYENDA', 'Marca y autoridad'],
              ['EMPRESARIO', 'Operación escalable'],
            ].map(([name, desc], idx) => (
              <div key={name} className="rounded-xl border border-hairline bg-surface p-4">
                <div className="font-mono text-xs text-muted-ink">0{idx + 1}</div>
                <div className="mt-2 font-display text-sm font-bold text-ink">{name}</div>
                <p className="mt-1 text-xs text-secondary">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 10. Preguntas frecuentes */}
        <section id="preguntas" className="border-y border-hairline bg-surface py-16 lg:py-24">
          <div className="mx-auto max-w-[880px] px-4 sm:px-6">
            <h2 className="text-center font-display text-3xl font-bold tracking-tight text-ink">
              Preguntas frecuentes
            </h2>
            <div className="mt-10 divide-y divide-hairline border-y border-hairline">
              {LANDING_FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 py-5 text-left text-base font-medium text-ink cursor-pointer"
                    >
                      <span>{item.q}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-muted-ink" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-muted-ink" />
                      )}
                    </button>
                    {isOpen && (
                      <p className="pb-5 pr-8 text-sm leading-relaxed text-secondary">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 11. CTA final de activación */}
        <section className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-20">
          <div className="rounded-2xl bg-[#0F4C81] px-6 py-12 text-center text-white sm:px-12 dark:bg-slate-900 dark:border dark:border-hairline">
            <h2 className="text-balance mx-auto max-w-2xl font-display text-3xl font-bold tracking-tight">
              Empieza hoy con tu asistente comercial inteligente
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-blue-100">
              Deja de trabajar para tu negocio. Haz que tu negocio trabaje contigo. Activa tu
              espacio local sin costos obligatorios ni bloqueos.
            </p>
            <button
              type="button"
              onClick={() => onEnterWorkspace('dashboard')}
              className="mt-8 inline-flex items-center gap-2 rounded-lg bg-white px-7 py-3.5 text-sm font-semibold text-[#0F4C81] transition hover:bg-blue-50 cursor-pointer"
            >
              ACTIVAR MI ASISTENTE IA
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </section>

        {/* 12. Contacto y presentación institucional */}
        <section id="contacto" className="border-t border-hairline bg-surface py-16 lg:py-24">
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#0F4C81] dark:text-blue-400">
                  Dirección institucional
                </p>
                <div className="mt-5 flex items-center gap-5">
                  <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-hairline bg-subtle">
                    <SafeImage
                      src={ASSETS.director}
                      alt="Pastor Psicólogo Jair Hernández, Director de JAIRRESTAURA"
                      className="h-full w-full"
                      imgClassName="h-full w-full object-cover object-top scale-[1.52] origin-[48%_14%]"
                      fallbackLabel="JH"
                    />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-ink">
                      Pastor Psicólogo Jair Hernández
                    </h3>
                    <p className="text-sm text-secondary">Director · JAIRRESTAURA</p>
                  </div>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-secondary">
                  JAIRRESTAURA SELLER IA nace para ayudar a emprendedores, profesionales, iglesias
                  y pequeñas empresas a atender mejor a sus clientes con ética, orden y tecnología
                  accesible que cuide su tiempo y sus relaciones.
                </p>
              </div>

              <div className="lg:col-span-7">
                <form
                  onSubmit={handleLeadSubmit}
                  className="rounded-xl border border-hairline bg-canvas p-6 sm:p-8"
                >
                  <h3 className="font-display text-xl font-semibold text-ink">
                    Solicita información o regístrate en tu CRM local
                  </h3>
                  <p className="mt-1 text-xs text-muted-ink">
                    Este formulario guarda el contacto directamente en el módulo CRM de tu navegador
                    con tu autorización expresa.
                  </p>

                  <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-secondary">
                        Nombre completo
                      </label>
                      <input
                        type="text"
                        value={leadName}
                        onChange={(e) => setLeadName(e.target.value)}
                        className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-[#0F4C81]"
                        placeholder="Tu nombre"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-secondary">
                        Teléfono / WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={leadPhone}
                        onChange={(e) => setLeadPhone(e.target.value)}
                        className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-[#0F4C81]"
                        placeholder="+57 ..."
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-secondary">
                        Correo electrónico
                      </label>
                      <input
                        type="email"
                        value={leadEmail}
                        onChange={(e) => setLeadEmail(e.target.value)}
                        className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-[#0F4C81]"
                        placeholder="nombre@negocio.com"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-secondary">
                        ¿Qué necesitas automatizar?
                      </label>
                      <input
                        type="text"
                        value={leadInterest}
                        onChange={(e) => setLeadInterest(e.target.value)}
                        className="w-full rounded-lg border border-hairline bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-[#0F4C81]"
                        placeholder="Atención, catálogo, seguimiento…"
                      />
                    </div>
                  </div>

                  <label className="mt-4 flex items-start gap-2.5 text-xs text-secondary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={leadConsent}
                      onChange={(e) => setLeadConsent(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-hairline accent-[#0F4C81]"
                    />
                    <span>
                      Autorizo el registro de estos datos únicamente para gestionar mi solicitud y
                      dar seguimiento comercial conforme a las normas de protección de datos.
                    </span>
                  </label>

                  {leadError && (
                    <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
                      {leadError}
                    </div>
                  )}

                  {leadSuccess && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-800 dark:border-teal-900 dark:bg-teal-950/40 dark:text-teal-300">
                      <span>Contacto registrado en tu CRM inteligente con consentimiento.</span>
                      <button
                        type="button"
                        onClick={() => onEnterWorkspace('crm')}
                        className="font-semibold underline cursor-pointer"
                      >
                        Ver en CRM
                      </button>
                    </div>
                  )}

                  <div className="mt-6 flex items-center justify-between gap-4">
                    <button
                      type="submit"
                      className="rounded-lg bg-[#0F4C81] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0A3962] cursor-pointer dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      Registrar solicitud
                    </button>
                    <button
                      type="button"
                      onClick={() => onEnterWorkspace('dashboard')}
                      className="text-xs font-medium text-muted-ink hover:text-ink cursor-pointer"
                    >
                      Ir al panel administrativo
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-hairline bg-canvas py-8">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-4 px-4 text-xs text-muted-ink sm:flex-row sm:px-6">
          <div>
            © {new Date().getFullYear()} JAIRRESTAURA SELLER IA · Dirección: Pastor Psicólogo Jair
            Hernández
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onToggleDark}
              className="inline-flex items-center gap-1.5 hover:text-ink cursor-pointer"
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              {darkMode ? 'Tema claro' : 'Tema oscuro'}
            </button>
            <button
              type="button"
              onClick={() => onEnterWorkspace('dashboard')}
              className="hover:text-ink cursor-pointer"
            >
              Panel SaaS
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
