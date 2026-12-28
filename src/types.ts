export type AIProvider = 'auto' | 'gemini' | 'local' | 'ollama' | 'koboldcpp' | 'custom';

export type UserRole = 'propietario' | 'administrador' | 'asesor';

export type LeadStatus =
  | 'nuevo'
  | 'prospecto'
  | 'interesado'
  | 'negociacion'
  | 'cliente'
  | 'recuperacion';

export type ChannelType =
  | 'whatsapp'
  | 'instagram'
  | 'messenger'
  | 'web'
  | 'correo'
  | 'simulacion';

export type ConversationStatus = 'activa' | 'espera' | 'humana' | 'cerrada';

export type FollowUpStatus = 'pendiente' | 'enviado' | 'recuperado' | 'cancelado';

export type SaleStatus = 'confirmada' | 'pendiente' | 'cancelada';

export type ProductType = 'producto' | 'servicio';

export type AutomationTrigger =
  | 'mensaje_recibido'
  | 'consulta_producto'
  | 'interes_detectado'
  | 'no_compra'
  | 'pago_confirmado'
  | 'intervencion_humana';

export type AutomationAction =
  | 'responder_ia'
  | 'presentar_catalogo'
  | 'registrar_prospecto'
  | 'programar_seguimiento'
  | 'registrar_venta'
  | 'notificar_administrador';

export interface Product {
  id: string;
  businessId: string;
  name: string;
  type: ProductType;
  category: string;
  description: string;
  price: number;
  currency: string;
  stock: number | null; // null = ilimitado / servicio
  available: boolean;
  promotion: string;
  purchaseUrl: string;
  imageUrl: string;
  consultationsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FAQItem {
  id: string;
  businessId: string;
  question: string;
  answer: string;
  category: string;
}

export interface Contact {
  id: string;
  businessId: string;
  name: string;
  phone: string;
  email: string;
  origin: ChannelType;
  interests: string[];
  status: LeadStatus;
  consent: boolean;
  consentSource: string;
  consentDate: string | null;
  notes: string;
  nextFollowUpAt: string | null;
  totalPurchased: number;
  purchaseCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sender: 'cliente' | 'seller' | 'humano' | 'sistema';
  text: string;
  timestamp: string;
  engineUsed?: string;
  intent?: string;
  secondaryIntents?: string[];
  suggestedProductIds?: string[];
  requiresHuman?: boolean;
}

export interface Conversation {
  id: string;
  businessId: string;
  contactId: string;
  contactName: string;
  channel: ChannelType;
  status: ConversationStatus;
  assignedTo: string;
  isDemo: boolean;
  messages: ChatMessage[];
  lastIntent: string;
  unreadCount: number;
  updatedAt: string;
  createdAt: string;
}

export interface FollowUp {
  id: string;
  businessId: string;
  contactId: string;
  contactName: string;
  conversationId: string | null;
  productId: string | null;
  reason: 'pregunto_no_compro' | 'compra_pendiente' | 'recordatorio' | 'recuperacion';
  scheduledFor: string;
  messageDraft: string;
  status: FollowUpStatus;
  authorized: boolean;
  createdAt: string;
}

export interface Sale {
  id: string;
  businessId: string;
  contactId: string;
  contactName: string;
  productId: string | null;
  productName: string;
  amount: number;
  currency: string;
  status: SaleStatus;
  channel: ChannelType;
  notes: string;
  isDemo: boolean;
  createdAt: string;
}

export interface AutomationRule {
  id: string;
  businessId: string;
  name: string;
  trigger: AutomationTrigger;
  conditionText: string;
  action: AutomationAction;
  actionDetail: string;
  enabled: boolean;
  executionsCount: number;
  createdAt: string;
}

export interface Campaign {
  id: string;
  businessId: string;
  name: string;
  channel: 'whatsapp' | 'correo' | 'instagram' | 'messenger';
  targetStatuses: LeadStatus[];
  messageTemplate: string;
  scheduledFor: string | null;
  recipientCount: number;
  excludedNoConsentCount: number;
  status: 'borrador' | 'programada_local' | 'pendiente_api';
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  businessId: string;
  actor: string;
  role: UserRole;
  action: string;
  detail: string;
  createdAt: string;
}

export interface BusinessProfile {
  id: string;
  name: string;
  director: string;
  sector: string;
  whatsappPhone: string;
  email: string;
  currency: string;
  welcomeMessage: string;
  toneGuidelines: string;
  objectionGuidelines: string;
  activePlan: 'gratuita' | 'crecimiento_opcional' | 'empresarial_opcional';
  aiProvider: AIProvider;
  activeUserName: string;
  activeUserRole: UserRole;
  privacyNotice: string;
  createdAt: string;
}

export interface PlanConfig {
  id: 'gratuita' | 'crecimiento_opcional' | 'empresarial_opcional';
  name: string;
  priceLabel: string;
  description: string;
  features: string[];
  recommendedLimitLabel: string;
  isActiveNow: boolean;
}

export interface WorkspaceState {
  version: number;
  businesses: BusinessProfile[];
  activeBusinessId: string;
  products: Product[];
  faqs: FAQItem[];
  contacts: Contact[];
  conversations: Conversation[];
  followUps: FollowUp[];
  sales: Sale[];
  automations: AutomationRule[];
  campaigns: Campaign[];
  auditLogs: AuditEntry[];
}

export interface AIStatusResponse {
  geminiConfigured: boolean;
  geminiStatus?: 'no_configurado' | 'configurado_sin_verificar' | 'disponible' | 'fallo_reciente';
  localReady: boolean;
  ollamaConfigured: boolean;
  ollamaModel: string | null;
  koboldConfigured: boolean;
  customConfigured: boolean;
}

export interface SellerAIReply {
  reply: string;
  engineUsed: 'gemini' | 'local' | 'ollama' | 'koboldcpp' | 'custom';
  intent:
    | 'saludo'
    | 'consulta_producto'
    | 'consulta_servicio'
    | 'recomendacion'
    | 'comparacion'
    | 'consulta_precio'
    | 'consulta_planes'
    | 'consulta_detalle'
    | 'consulta_pago'
    | 'contratacion'
    | 'objecion'
    | 'pregunta_frecuente'
    | 'datos_contacto'
    | 'solicitud_humana'
    | 'producto_inexistente'
    | 'consulta_general';
  secondaryIntents?: string[];
  contextUsed?: boolean;
  recommendationReason?: string | null;
  matchedProductIds: string[];
  shouldCaptureLead: boolean;
  suggestedFollowUpReason: string | null;
  requiresHuman: boolean;
  detectedName?: string;
  detectedPhone?: string;
  detectedEmail?: string;
  warning?: string;
}
