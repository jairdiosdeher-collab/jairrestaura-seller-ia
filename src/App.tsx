import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bot,
  CalendarClock,
  Globe,
  LayoutDashboard,
  Megaphone,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Plug,
  Settings,
  Sun,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { askSellerAI, fetchAIStatus } from './lib/aiClient';
import { createInitialState } from './lib/constants';
import { loadWorkspaceState, saveWorkspaceState } from './lib/db';
import type {
  AIStatusResponse,
  AutomationRule,
  BusinessProfile,
  Campaign,
  ChannelType,
  Contact,
  Conversation,
  ConversationStatus,
  FAQItem,
  FollowUp,
  Product,
  Sale,
  WorkspaceState,
} from './types';
import { LandingPage } from './components/LandingPage';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { DashboardView } from './components/workspace/DashboardView';
import { InboxView } from './components/workspace/InboxView';
import { CRMView } from './components/workspace/CRMView';
import { AgentView } from './components/workspace/AgentView';
import { FollowUpsView } from './components/workspace/FollowUpsView';
import { CatalogView } from './components/workspace/CatalogView';
import { AutomationsView } from './components/workspace/AutomationsView';
import { AnalyticsView } from './components/workspace/AnalyticsView';
import { CampaignsView } from './components/workspace/CampaignsView';
import { LevelsView } from './components/workspace/LevelsView';
import { IntegrationsView } from './components/workspace/IntegrationsView';
import { SettingsView } from './components/workspace/SettingsView';
import { NewSaleModal } from './components/workspace/NewSaleModal';

type ViewMode = 'landing' | 'workspace';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'inbox', label: 'Conversaciones', icon: MessageSquare },
  { id: 'crm', label: 'CRM inteligente', icon: Users },
  { id: 'agent', label: 'Agente SELLER JAIR', icon: Bot },
  { id: 'followups', label: 'Seguimiento', icon: CalendarClock },
  { id: 'catalog', label: 'Catálogo', icon: Package },
  { id: 'automations', label: 'Automatizaciones', icon: Workflow },
  { id: 'analytics', label: 'Analítica', icon: BarChart3 },
  { id: 'campaigns', label: 'Campañas', icon: Megaphone },
  { id: 'levels', label: 'Niveles', icon: Award },
  { id: 'integrations', label: 'Integraciones', icon: Plug },
  { id: 'settings', label: 'Configuración', icon: Settings },
] as const;

export default function App() {
  const [state, setState] = useState<WorkspaceState>(() => createInitialState());
  const [hydrated, setHydrated] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('landing');
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [aiStatus, setAiStatus] = useState<AIStatusResponse>({
    geminiConfigured: false,
    localReady: true,
    ollamaConfigured: false,
    ollamaModel: null,
    koboldConfigured: false,
    customConfigured: false,
  });
  const [saleModalOpen, setSaleModalOpen] = useState(false);
  const [saleDefaultContactId, setSaleDefaultContactId] = useState<string | undefined>(undefined);

  useEffect(() => {
    const savedTheme = localStorage.getItem('jairrestaura_theme');
    if (savedTheme === 'dark') {
      setDarkMode(true);
      document.documentElement.classList.add('dark');
    }
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('jairrestaura_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('jairrestaura_theme', 'light');
    }
  }, [darkMode]);

  useEffect(() => {
    loadWorkspaceState().then((loaded) => {
      setState(loaded);
      setHydrated(true);
    });
    fetchAIStatus().then(setAiStatus);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    saveWorkspaceState(state);
  }, [state, hydrated]);

  const business = useMemo(
    () =>
      state.businesses.find((b) => b.id === state.activeBusinessId) ?? state.businesses[0],
    [state.businesses, state.activeBusinessId],
  );

  const bizProducts = useMemo(
    () => state.products.filter((p) => p.businessId === business.id),
    [state.products, business.id],
  );
  const bizFaqs = useMemo(
    () => state.faqs.filter((f) => f.businessId === business.id),
    [state.faqs, business.id],
  );
  const bizContacts = useMemo(
    () => state.contacts.filter((c) => c.businessId === business.id),
    [state.contacts, business.id],
  );
  const bizFollowUps = useMemo(
    () => state.followUps.filter((f) => f.businessId === business.id),
    [state.followUps, business.id],
  );
  const bizAutomations = useMemo(
    () => state.automations.filter((a) => a.businessId === business.id),
    [state.automations, business.id],
  );
  const bizCampaigns = useMemo(
    () => state.campaigns.filter((c) => c.businessId === business.id),
    [state.campaigns, business.id],
  );

  function addAudit(prev: WorkspaceState, action: string, detail: string): WorkspaceState['auditLogs'] {
    return [
      {
        id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        businessId: prev.activeBusinessId,
        actor: business.activeUserName,
        role: business.activeUserRole,
        action,
        detail,
        createdAt: new Date().toISOString(),
      },
      ...prev.auditLogs,
    ].slice(0, 100);
  }

  function updateBusiness(patch: Partial<BusinessProfile>) {
    setState((prev) => ({
      ...prev,
      businesses: prev.businesses.map((b) =>
        b.id === prev.activeBusinessId ? { ...b, ...patch } : b,
      ),
    }));
  }

  function createBusiness(name: string, sector: string, currency: string) {
    const id = `biz-${Date.now()}`;
    const now = new Date().toISOString();
    const newBiz: BusinessProfile = {
      ...business,
      id,
      name,
      sector,
      currency,
      welcomeMessage: `¡Hola! Soy SELLER JAIR, asistente comercial de ${name}.`,
      createdAt: now,
    };
    setState((prev) => ({
      ...prev,
      businesses: [...prev.businesses, newBiz],
      activeBusinessId: id,
      auditLogs: addAudit(prev, 'Nuevo negocio creado', `${name} (${currency})`),
    }));
  }

  function saveContact(contact: Contact, isNew: boolean) {
    setState((prev) => ({
      ...prev,
      contacts: isNew
        ? [contact, ...prev.contacts]
        : prev.contacts.map((c) => (c.id === contact.id ? contact : c)),
      auditLogs: addAudit(
        prev,
        isNew ? 'Contacto registrado' : 'Contacto actualizado',
        `${contact.name} · Estado: ${contact.status}`,
      ),
    }));
  }

  function deleteContact(id: string) {
    setState((prev) => {
      const target = prev.contacts.find((c) => c.id === id);
      return {
        ...prev,
        contacts: prev.contacts.filter((c) => c.id !== id),
        auditLogs: addAudit(prev, 'Contacto eliminado', target?.name || id),
      };
    });
  }

  function saveProduct(product: Product, isNew: boolean) {
    setState((prev) => ({
      ...prev,
      products: isNew
        ? [product, ...prev.products]
        : prev.products.map((p) => (p.id === product.id ? product : p)),
      auditLogs: addAudit(
        prev,
        isNew ? 'Producto agregado' : 'Producto actualizado',
        `${product.name} · ${product.price} ${product.currency}`,
      ),
    }));
  }

  function deleteProduct(id: string) {
    setState((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== id),
      auditLogs: addAudit(prev, 'Producto eliminado', id),
    }));
  }

  function saveFaq(faq: FAQItem) {
    setState((prev) => ({
      ...prev,
      faqs: [faq, ...prev.faqs],
      auditLogs: addAudit(prev, 'Pregunta frecuente agregada', faq.question),
    }));
  }

  function deleteFaq(id: string) {
    setState((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((f) => f.id !== id),
    }));
  }

  function saveFollowUp(item: FollowUp, isNew: boolean) {
    setState((prev) => ({
      ...prev,
      followUps: isNew
        ? [item, ...prev.followUps]
        : prev.followUps.map((f) => (f.id === item.id ? item : f)),
      auditLogs: addAudit(
        prev,
        isNew ? 'Seguimiento programado' : 'Seguimiento actualizado',
        `${item.contactName} · ${item.status}`,
      ),
    }));
  }

  function deleteFollowUp(id: string) {
    setState((prev) => ({
      ...prev,
      followUps: prev.followUps.filter((f) => f.id !== id),
    }));
  }

  function saveAutomation(rule: AutomationRule, isNew: boolean) {
    setState((prev) => ({
      ...prev,
      automations: isNew
        ? [rule, ...prev.automations]
        : prev.automations.map((a) => (a.id === rule.id ? rule : a)),
      auditLogs: addAudit(
        prev,
        isNew ? 'Regla creada' : 'Regla actualizada',
        `${rule.name} (${rule.enabled ? 'Activa' : 'Pausada'})`,
      ),
    }));
  }

  function deleteAutomation(id: string) {
    setState((prev) => ({
      ...prev,
      automations: prev.automations.filter((a) => a.id !== id),
    }));
  }

  function saveCampaign(campaign: Campaign, isNew: boolean) {
    setState((prev) => ({
      ...prev,
      campaigns: isNew
        ? [campaign, ...prev.campaigns]
        : prev.campaigns.map((c) => (c.id === campaign.id ? campaign : c)),
      auditLogs: addAudit(prev, 'Campaña guardada', `${campaign.name} (${campaign.recipientCount} autorizados)`),
    }));
  }

  function deleteCampaign(id: string) {
    setState((prev) => ({
      ...prev,
      campaigns: prev.campaigns.filter((c) => c.id !== id),
    }));
  }

  function recordSale(sale: Sale) {
    setState((prev) => {
      const updatedContacts = sale.contactId
        ? prev.contacts.map((c) =>
            c.id === sale.contactId
              ? {
                  ...c,
                  status: 'cliente' as const,
                  purchaseCount: c.purchaseCount + 1,
                  totalPurchased: c.totalPurchased + sale.amount,
                  updatedAt: new Date().toISOString(),
                }
              : c,
          )
        : prev.contacts;
      const updatedAutos = prev.automations.map((a) =>
        a.businessId === prev.activeBusinessId && a.enabled && a.trigger === 'pago_confirmado'
          ? { ...a, executionsCount: a.executionsCount + 1 }
          : a,
      );
      return {
        ...prev,
        sales: [sale, ...prev.sales],
        contacts: updatedContacts,
        automations: updatedAutos,
        auditLogs: addAudit(
          prev,
          'Venta real confirmada',
          `${sale.contactName} · ${sale.productName} (${sale.amount} ${sale.currency})`,
        ),
      };
    });
  }

  function handleLandingLead(payload: {
    name: string;
    phone: string;
    email: string;
    interest: string;
    consent: boolean;
  }) {
    const now = new Date().toISOString();
    const contact: Contact = {
      id: `cnt-${Date.now()}`,
      businessId: business.id,
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      origin: 'web',
      interests: payload.interest ? [payload.interest] : [],
      status: 'interesado',
      consent: payload.consent,
      consentSource: 'Formulario web comercial',
      consentDate: payload.consent ? now : null,
      notes: 'Registrado desde la página de presentación comercial.',
      nextFollowUpAt: new Date(Date.now() + 86400000).toISOString(),
      totalPurchased: 0,
      purchaseCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    saveContact(contact, true);
  }

  async function createConversationAndReply(payload: {
    contactName: string;
    phone: string;
    email: string;
    channel: ChannelType;
    initialMessage: string;
    isDemo: boolean;
    consent: boolean;
  }): Promise<string> {
    const now = new Date().toISOString();
    const convId = `conv-${Date.now()}`;
    const contactId = `cnt-${Date.now()}`;

    const newContact: Contact = {
      id: contactId,
      businessId: business.id,
      name: payload.contactName,
      phone: payload.phone,
      email: payload.email,
      origin: payload.channel,
      interests: [],
      status: 'nuevo',
      consent: payload.consent,
      consentSource: `Conversación (${payload.channel})`,
      consentDate: payload.consent ? now : null,
      notes: payload.isDemo ? 'Creado desde conversación de prueba.' : '',
      nextFollowUpAt: null,
      totalPurchased: 0,
      purchaseCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const userMsg = {
      id: `msg-u-${Date.now()}`,
      sender: 'cliente' as const,
      text: payload.initialMessage,
      timestamp: now,
    };

    const newConv: Conversation = {
      id: convId,
      businessId: business.id,
      contactId,
      contactName: payload.contactName,
      channel: payload.channel,
      status: 'activa',
      assignedTo: 'SELLER JAIR',
      isDemo: payload.isDemo,
      messages: [userMsg],
      lastIntent: 'consulta_general',
      unreadCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    setState((prev) => ({
      ...prev,
      contacts: payload.isDemo ? prev.contacts : [newContact, ...prev.contacts],
      conversations: [newConv, ...prev.conversations],
    }));

    const aiRes = await askSellerAI({
      business,
      products: bizProducts,
      faqs: bizFaqs,
      history: [userMsg],
      userMessage: payload.initialMessage,
      contactName: payload.contactName,
      contactAuthorized: payload.consent,
    });

    applyAiReplyEffects(convId, payload.contactName, payload.isDemo, payload.consent, contactId, aiRes);
    return convId;
  }

  async function sendConversationMessage(
    conversationId: string,
    text: string,
    sender: 'cliente' | 'humano',
    autoReply: boolean,
  ) {
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (!conv) return;
    const now = new Date().toISOString();
    const newMsg = {
      id: `msg-${Date.now()}`,
      sender,
      text,
      timestamp: now,
    };

    const updatedMessages = [...conv.messages, newMsg];
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              messages: updatedMessages,
              status: sender === 'humano' ? 'activa' : c.status,
              updatedAt: now,
            }
          : c,
      ),
    }));

    if (sender === 'cliente' && autoReply && conv.status !== 'humana') {
      const contact = state.contacts.find((c) => c.id === conv.contactId);
      const aiRes = await askSellerAI({
        business,
        products: bizProducts,
        faqs: bizFaqs,
        history: updatedMessages,
        userMessage: text,
        contactName: conv.contactName,
        contactAuthorized: Boolean(contact?.consent),
      });
      applyAiReplyEffects(
        conversationId,
        conv.contactName,
        conv.isDemo,
        Boolean(contact?.consent),
        conv.contactId,
        aiRes,
      );
    }
  }

  function applyAiReplyEffects(
    convId: string,
    contactName: string,
    isDemo: boolean,
    hasConsent: boolean,
    contactId: string,
    aiRes: Awaited<ReturnType<typeof askSellerAI>>,
  ) {
    const now = new Date().toISOString();
    setState((prev) => {
      const sellerMsg = {
        id: `msg-s-${Date.now()}`,
        sender: 'seller' as const,
        text: aiRes.reply,
        timestamp: now,
        engineUsed: aiRes.engineUsed,
        intent: aiRes.intent,
        secondaryIntents: aiRes.secondaryIntents,
        suggestedProductIds: aiRes.matchedProductIds,
        requiresHuman: aiRes.requiresHuman,
      };

      const nextStatus: ConversationStatus = aiRes.requiresHuman ? 'humana' : 'activa';

      // Track real product consultations (excluding demo)
      const nextProducts = !isDemo && aiRes.matchedProductIds.length > 0
        ? prev.products.map((p) =>
            aiRes.matchedProductIds.includes(p.id)
              ? { ...p, consultationsCount: p.consultationsCount + 1 }
              : p,
          )
        : prev.products;

      // Trigger automation counters honestly
      const nextAutos = prev.automations.map((a) => {
        if (a.businessId !== prev.activeBusinessId || !a.enabled) return a;
        if (a.trigger === 'mensaje_recibido') return { ...a, executionsCount: a.executionsCount + 1 };
        if (a.trigger === 'consulta_producto' && aiRes.matchedProductIds.length > 0) {
          return { ...a, executionsCount: a.executionsCount + 1 };
        }
        if (a.trigger === 'interes_detectado' && aiRes.shouldCaptureLead) {
          return { ...a, executionsCount: a.executionsCount + 1 };
        }
        if (a.trigger === 'no_compra' && aiRes.suggestedFollowUpReason) {
          return { ...a, executionsCount: a.executionsCount + 1 };
        }
        if (a.trigger === 'intervencion_humana' && aiRes.requiresHuman) {
          return { ...a, executionsCount: a.executionsCount + 1 };
        }
        return a;
      });

      // Optionally update existing contact status / detected info strictly respecting explicit consent
      const nextContacts = !isDemo
        ? prev.contacts.map((c) => {
            if (c.id !== contactId) return c;
            return {
              ...c,
              status:
                aiRes.intent === 'contratacion' && c.status !== 'cliente'
                  ? 'interesado'
                  : c.status,
              phone: c.consent ? c.phone || aiRes.detectedPhone || '' : c.phone,
              email: c.consent ? c.email || aiRes.detectedEmail || '' : c.email,
              updatedAt: now,
            };
          })
        : prev.contacts;

      // Automatically schedule follow-up if rule enabled & not demo & real reason
      const followUpRuleOn = prev.automations.some(
        (a) => a.businessId === prev.activeBusinessId && a.enabled && a.trigger === 'no_compra',
      );
      const shouldAddFollowUp =
        !isDemo &&
        followUpRuleOn &&
        Boolean(aiRes.suggestedFollowUpReason) &&
        prev.contacts.some((c) => c.id === contactId);

      const nextFollowUps = shouldAddFollowUp
        ? [
            {
              id: `fu-auto-${Date.now()}`,
              businessId: prev.activeBusinessId,
              contactId,
              contactName,
              conversationId: convId,
              productId: aiRes.matchedProductIds[0] || null,
              reason: aiRes.intent === 'objecion' ? ('recuperacion' as const) : ('pregunto_no_compro' as const),
              scheduledFor: new Date(Date.now() + 86400000).toISOString(),
              messageDraft: `Hola ${contactName}, quedamos atentos si tienes alguna inquietud sobre la información que compartimos en ${business.name}.`,
              status: 'pendiente' as const,
              authorized: hasConsent,
              createdAt: now,
            },
            ...prev.followUps,
          ]
        : prev.followUps;

      return {
        ...prev,
        products: nextProducts,
        automations: nextAutos,
        contacts: nextContacts,
        followUps: nextFollowUps,
        conversations: prev.conversations.map((c) =>
          c.id === convId
            ? {
                ...c,
                messages: [...c.messages, sellerMsg],
                lastIntent: aiRes.intent,
                status: nextStatus,
                updatedAt: now,
              }
            : c,
        ),
        auditLogs: aiRes.requiresHuman
          ? addAudit(prev, 'Escalado a atención humana', `Conversación con ${contactName}`)
          : prev.auditLogs,
      };
    });
  }

  function updateConversationStatus(conversationId: string, status: ConversationStatus) {
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId ? { ...c, status, updatedAt: new Date().toISOString() } : c,
      ),
    }));
  }

  function handleQuickFollowUp(conv: Conversation) {
    const contact = state.contacts.find((c) => c.id === conv.contactId);
    const fu: FollowUp = {
      id: `fu-${Date.now()}`,
      businessId: business.id,
      contactId: conv.contactId,
      contactName: conv.contactName,
      conversationId: conv.id,
      productId: null,
      reason: 'recordatorio',
      scheduledFor: new Date(Date.now() + 86400000).toISOString(),
      messageDraft: `Hola ${conv.contactName}, seguimos atentos para ayudarte con tu consulta en ${business.name}.`,
      status: 'pendiente',
      authorized: Boolean(contact?.consent),
      createdAt: new Date().toISOString(),
    };
    saveFollowUp(fu, true);
    setActiveTab('followups');
  }

  function handleQuickSale(conv: Conversation) {
    setSaleDefaultContactId(conv.contactId);
    setSaleModalOpen(true);
  }

  if (viewMode === 'landing') {
    return (
      <>
        <LandingPage
          business={business}
          products={bizProducts}
          faqs={bizFaqs}
          darkMode={darkMode}
          onToggleDark={() => setDarkMode((v) => !v)}
          onEnterWorkspace={(tab) => {
            if (tab) setActiveTab(tab);
            setViewMode('workspace');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
          onCreateLead={handleLandingLead}
        />
        <OfflineIndicator />
      </>
    );
  }

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Workspace Sidebar (248px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-hairline bg-surface transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-hairline px-5">
          <button
            type="button"
            onClick={() => setViewMode('landing')}
            className="text-left font-display text-sm font-bold tracking-tight text-ink cursor-pointer"
          >
            JAIRRESTAURA SELLER IA
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-muted-ink lg:hidden cursor-pointer"
            aria-label="Cerrar barra lateral"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                  active
                    ? 'bg-[#0F4C81]/10 text-[#0F4C81] dark:bg-blue-500/15 dark:text-blue-400'
                    : 'text-secondary hover:bg-subtle hover:text-ink'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-hairline p-4">
          <PWAInstallButton compact />
          <div className="text-xs">
            <div className="truncate font-semibold text-ink">{business.name}</div>
            <div className="truncate text-muted-ink">
              {business.activeUserName} · {business.activeUserRole}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setViewMode('landing')}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-hairline bg-canvas py-2 text-xs font-medium text-secondary hover:bg-subtle hover:text-ink cursor-pointer"
          >
            <Globe className="h-3.5 w-3.5" />
            Ver página comercial
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-hairline bg-surface/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-secondary hover:bg-subtle lg:hidden cursor-pointer"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="truncate text-sm text-muted-ink">
              <span>{business.name}</span>
              <span className="mx-2" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-ink">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              className="rounded-lg border border-hairline bg-canvas p-2 text-secondary hover:bg-subtle hover:text-ink cursor-pointer"
              aria-label={darkMode ? 'Activar tema claro' : 'Activar tema oscuro'}
            >
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:py-8">
          {activeTab === 'dashboard' && (
            <DashboardView
              state={state}
              business={business}
              aiStatus={aiStatus}
              onNavigate={setActiveTab}
              onOpenNewSale={() => {
                setSaleDefaultContactId(undefined);
                setSaleModalOpen(true);
              }}
            />
          )}
          {activeTab === 'inbox' && (
            <InboxView
              state={state}
              business={business}
              products={bizProducts}
              onCreateConversation={createConversationAndReply}
              onSendMessage={sendConversationMessage}
              onUpdateStatus={updateConversationStatus}
              onQuickFollowUp={handleQuickFollowUp}
              onQuickSale={handleQuickSale}
            />
          )}
          {activeTab === 'crm' && (
            <CRMView
              business={business}
              contacts={bizContacts}
              onSaveContact={saveContact}
              onDeleteContact={deleteContact}
            />
          )}
          {activeTab === 'agent' && (
            <AgentView
              business={business}
              products={bizProducts}
              faqs={bizFaqs}
              aiStatus={aiStatus}
              onUpdateBusiness={updateBusiness}
              onSaveFaq={saveFaq}
              onDeleteFaq={deleteFaq}
            />
          )}
          {activeTab === 'followups' && (
            <FollowUpsView
              business={business}
              contacts={bizContacts}
              followUps={bizFollowUps}
              onSaveFollowUp={saveFollowUp}
              onDeleteFollowUp={deleteFollowUp}
            />
          )}
          {activeTab === 'catalog' && (
            <CatalogView
              business={business}
              products={bizProducts}
              onSaveProduct={saveProduct}
              onDeleteProduct={deleteProduct}
            />
          )}
          {activeTab === 'automations' && (
            <AutomationsView
              business={business}
              automations={bizAutomations}
              onSaveAutomation={saveAutomation}
              onDeleteAutomation={deleteAutomation}
            />
          )}
          {activeTab === 'analytics' && (
            <AnalyticsView state={state} business={business} />
          )}
          {activeTab === 'campaigns' && (
            <CampaignsView
              business={business}
              contacts={bizContacts}
              campaigns={bizCampaigns}
              onSaveCampaign={saveCampaign}
              onDeleteCampaign={deleteCampaign}
            />
          )}
          {activeTab === 'levels' && (
            <LevelsView state={state} business={business} />
          )}
          {activeTab === 'integrations' && <IntegrationsView />}
          {activeTab === 'settings' && (
            <SettingsView
              state={state}
              business={business}
              aiStatus={aiStatus}
              onUpdateBusiness={updateBusiness}
              onCreateBusiness={createBusiness}
              onSwitchBusiness={(id) =>
                setState((prev) => ({ ...prev, activeBusinessId: id }))
              }
              onReplaceState={(next) => setState(next)}
              onResetWorkspace={() => setState(createInitialState())}
            />
          )}
        </main>
      </div>

      {saleModalOpen && (
        <NewSaleModal
          business={business}
          contacts={bizContacts}
          products={bizProducts}
          defaultContactId={saleDefaultContactId}
          onClose={() => setSaleModalOpen(false)}
          onConfirm={recordSale}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
