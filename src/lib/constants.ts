import type {
  AutomationRule,
  BusinessProfile,
  FAQItem,
  PlanConfig,
  Product,
  WorkspaceState,
} from '../types';

export const ASSETS = {
  hero: '/src/assets/images/hero_workspace_ia_1798492363575.jpg',
  director: '/src/assets/images/director_portrait_jair_1798492363507.jpg',
  mentoria: '/src/assets/images/catalog_mentoria_1798492363728.jpg',
  curso: '/src/assets/images/catalog_curso_digital_1798492363935.jpg',
  automatizacion: '/src/assets/images/catalog_automatizacion_1798492364651.jpg',
} as const;

export const DEFAULT_BUSINESS_ID = 'biz-jairrestaura';

export function createInitialState(): WorkspaceState {
  const now = new Date().toISOString();

  const defaultBusiness: BusinessProfile = {
    id: DEFAULT_BUSINESS_ID,
    name: 'JAIRRESTAURA',
    director: 'Pastor Psicólogo Jair Hernández',
    sector: 'Acompañamiento, formación y automatización comercial',
    whatsappPhone: '',
    email: '',
    currency: 'COP',
    welcomeMessage:
      '¡Hola! Soy SELLER JAIR, asistente comercial inteligente de JAIRRESTAURA. Puedo informarte precios reales de nuestro catálogo, responder preguntas frecuentes y ayudarte a coordinar tu atención.',
    toneGuidelines:
      'Español natural, amable, respetuoso, claro y orientado a ayudar al cliente con transparencia y profesionalismo.',
    objectionGuidelines:
      'Escucha la duda con empatía, evita presionar, comparte únicamente datos verificables del catálogo y ofrece seguimiento o atención humana cuando sea conveniente.',
    activePlan: 'gratuita',
    aiProvider: 'auto',
    activeUserName: 'Jair Hernández',
    activeUserRole: 'propietario',
    privacyNotice:
      'Solo almacenamos datos de contacto con autorización expresa del cliente para atender su solicitud y realizar seguimientos comerciales.',
    createdAt: now,
  };

  // Plantillas de catálogo iniciales editables (sin ventas ficticias)
  const initialProducts: Product[] = [
    {
      id: 'prod-diagnostico',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Sesión de Diagnóstico Comercial',
      type: 'servicio',
      category: 'Consultoría',
      description:
        'Sesión individual de 60 minutos para ordenar tu proceso de atención, catálogo, seguimiento y automatización con IA.',
      price: 120000,
      currency: 'COP',
      stock: null,
      available: true,
      promotion: '',
      purchaseUrl: '',
      imageUrl: ASSETS.mentoria,
      consultationsCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-guia',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Guía Práctica de Ventas y Seguimiento IA',
      type: 'producto',
      category: 'Formación digital',
      description:
        'Manual estructurado con guiones respetuosos, manejo de objeciones y flujos de seguimiento para emprendedores.',
      price: 49000,
      currency: 'COP',
      stock: null,
      available: true,
      promotion: 'Precio de lanzamiento editable',
      purchaseUrl: '',
      imageUrl: ASSETS.curso,
      consultationsCount: 0,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'prod-implementacion',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Implementación Guiada Seller IA',
      type: 'servicio',
      category: 'Automatización',
      description:
        'Acompañamiento para cargar tu catálogo real, preguntas frecuentes, reglas de automatización y preparación de canales.',
      price: 350000,
      currency: 'COP',
      stock: 5,
      available: true,
      promotion: '',
      purchaseUrl: '',
      imageUrl: ASSETS.automatizacion,
      consultationsCount: 0,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const initialFaqs: FAQItem[] = [
    {
      id: 'faq-1',
      businessId: DEFAULT_BUSINESS_ID,
      question: '¿Cómo funciona el asistente SELLER JAIR?',
      answer:
        'SELLER JAIR responde consultas basándose exclusivamente en tu catálogo oficial y tus preguntas frecuentes. Nunca inventa precios, existencias ni confirma pagos sin verificación.',
      category: 'General',
    },
    {
      id: 'faq-2',
      businessId: DEFAULT_BUSINESS_ID,
      question: '¿Cuál es el horario de atención?',
      answer:
        'El asistente digital atiende mensajes 24/7. Cuando un caso requiere intervención humana, la conversación queda marcada para respuesta del propietario o asesor.',
      category: 'Atención',
    },
    {
      id: 'faq-3',
      businessId: DEFAULT_BUSINESS_ID,
      question: '¿Cómo se protegen los datos de los clientes?',
      answer:
        'Cada contacto registra si otorgó consentimiento para recibir comunicaciones. Puedes exportar o eliminar la información cuando lo requieras.',
      category: 'Privacidad',
    },
  ];

  const initialAutomations: AutomationRule[] = [
    {
      id: 'auto-1',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Respuesta automática inicial',
      trigger: 'mensaje_recibido',
      conditionText: 'Todo mensaje entrante sin atención humana asignada',
      action: 'responder_ia',
      actionDetail: 'SELLER JAIR responde usando el motor de IA activo y el catálogo oficial.',
      enabled: true,
      executionsCount: 0,
      createdAt: now,
    },
    {
      id: 'auto-2',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Presentación de producto',
      trigger: 'consulta_producto',
      conditionText: 'El cliente pregunta por un producto, servicio o precio',
      action: 'presentar_catalogo',
      actionDetail: 'Muestra precio real, disponibilidad, promoción y enlace oficial.',
      enabled: true,
      executionsCount: 0,
      createdAt: now,
    },
    {
      id: 'auto-3',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Captura de prospecto interesado',
      trigger: 'interes_detectado',
      conditionText: 'El cliente expresa intención de compra o comparte datos',
      action: 'registrar_prospecto',
      actionDetail: 'Crea o actualiza el contacto en el CRM inteligente en estado Interesado.',
      enabled: true,
      executionsCount: 0,
      createdAt: now,
    },
    {
      id: 'auto-4',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Seguimiento comercial respetuoso',
      trigger: 'no_compra',
      conditionText: 'Consultó precio o mostró objeción sin concretar compra',
      action: 'programar_seguimiento',
      actionDetail: 'Crea un recordatorio pendiente en la cola de seguimientos.',
      enabled: true,
      executionsCount: 0,
      createdAt: now,
    },
    {
      id: 'auto-5',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Registro de venta confirmada',
      trigger: 'pago_confirmado',
      conditionText: 'El administrador confirma manualmente un pago real',
      action: 'registrar_venta',
      actionDetail: 'Actualiza el historial del cliente, ventas confirmadas e ingresos.',
      enabled: true,
      executionsCount: 0,
      createdAt: now,
    },
    {
      id: 'auto-6',
      businessId: DEFAULT_BUSINESS_ID,
      name: 'Escalado a atención humana',
      trigger: 'intervencion_humana',
      conditionText: 'El cliente pide hablar con una persona o hay reclamo',
      action: 'notificar_administrador',
      actionDetail: 'Marca la conversación en estado Atención humana prioritaria.',
      enabled: true,
      executionsCount: 0,
      createdAt: now,
    },
  ];

  return {
    version: 1,
    businesses: [defaultBusiness],
    activeBusinessId: DEFAULT_BUSINESS_ID,
    products: initialProducts,
    faqs: initialFaqs,
    // Cero ventas ficticias, cero clientes inventados como reales
    contacts: [],
    conversations: [],
    followUps: [],
    sales: [],
    automations: initialAutomations,
    campaigns: [],
    auditLogs: [
      {
        id: 'audit-init',
        businessId: DEFAULT_BUSINESS_ID,
        actor: 'Sistema',
        role: 'propietario',
        action: 'Inicialización de espacio',
        detail: 'Espacio de trabajo creado con catálogo editable inicial y cero ventas ficticias.',
        createdAt: now,
      },
    ],
  };
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: 'Mensajería' | 'Captación' | 'Automatización' | 'Comercio' | 'Pagos';
  status: 'conectada' | 'requiere_configuracion' | 'en_desarrollo';
  description: string;
  setupNote: string;
}

export const INTEGRATIONS_LIST: IntegrationItem[] = [
  {
    id: 'int-webhook',
    name: 'Webhooks (API entrante)',
    category: 'Automatización',
    status: 'requiere_configuracion',
    description:
      'Endpoint POST /api/webhooks/incoming preparado para Express y Vercel Functions. Rechaza solicitudes sin WEBHOOK_SECRET válido y guarda solo metadatos temporales en memoria.',
    setupNote:
      'Obligatorio: define WEBHOOK_SECRET en las variables del servidor y envía el encabezado x-webhook-token. Aún no persiste eventos en base de datos externa.',
  },
  {
    id: 'int-webform',
    name: 'Formulario web comercial (local)',
    category: 'Captación',
    status: 'conectada',
    description:
      'Guarda el registro con consentimiento únicamente en el CRM local (IndexedDB) de este navegador; no envía datos ni correos a un servidor externo.',
    setupNote: 'Activo de forma local sin claves externas.',
  },
  {
    id: 'int-whatsapp',
    name: 'WhatsApp Business Cloud API',
    category: 'Mensajería',
    status: 'requiere_configuracion',
    description: 'Recepción y envío real de mensajes oficiales desde Meta WhatsApp Business Platform.',
    setupNote: 'Requiere cuenta verificada en Meta Developers, Phone Number ID, token permanente y configurar el webhook.',
  },
  {
    id: 'int-instagram',
    name: 'Instagram Messaging API',
    category: 'Mensajería',
    status: 'requiere_configuracion',
    description: 'Atención automatizada de mensajes directos desde cuentas profesionales de Instagram.',
    setupNote: 'Requiere vincular cuenta profesional a una página de Facebook y permisos de Meta Graph API.',
  },
  {
    id: 'int-messenger',
    name: 'Facebook Messenger',
    category: 'Mensajería',
    status: 'requiere_configuracion',
    description: 'Bandeja unificada para responder consultas desde la página comercial de Facebook.',
    setupNote: 'Requiere Page Access Token y suscripción al webhook de mensajes.',
  },
  {
    id: 'int-email',
    name: 'Correo electrónico (SMTP / API)',
    category: 'Mensajería',
    status: 'requiere_configuracion',
    description: 'Envío de confirmaciones, seguimientos autorizados e informes comerciales.',
    setupNote: 'Requiere configurar credenciales SMTP o proveedor transaccional en el servidor.',
  },
  {
    id: 'int-make',
    name: 'Make (Integromat)',
    category: 'Automatización',
    status: 'requiere_configuracion',
    description: 'Orquestación de escenarios externos usando el webhook entrante de la plataforma.',
    setupNote: 'Apunta un módulo HTTP de Make hacia /api/webhooks/incoming con encabezado x-webhook-token.',
  },
  {
    id: 'int-sheets',
    name: 'Google Sheets',
    category: 'Automatización',
    status: 'en_desarrollo',
    description: 'Sincronización bidireccional de prospectos y ventas con hojas de cálculo en Google Drive.',
    setupNote: 'Actualmente disponible exportación directa en CSV desde el CRM.',
  },
  {
    id: 'int-store',
    name: 'Tiendas virtuales (Shopify / WooCommerce)',
    category: 'Comercio',
    status: 'en_desarrollo',
    description: 'Importación automática de inventario, variantes, precios y estado de pedidos.',
    setupNote: 'En fase de diseño de conectores modulares.',
  },
  {
    id: 'int-payments',
    name: 'Pasarelas de pago',
    category: 'Pagos',
    status: 'en_desarrollo',
    description: 'Confirmación automática de pagos verificados por Wompi, Mercado Pago o Stripe.',
    setupNote: 'Actualmente las ventas se registran y confirman de forma manual y transparente.',
  },
];

export const COMMERCIAL_PLANS: PlanConfig[] = [
  {
    id: 'gratuita',
    name: 'Cuenta gratuita',
    priceLabel: 'Sin costo',
    description: 'Ideal para emprendedores, profesionales e iglesias que inician su operación con IA.',
    features: [
      'Asistente SELLER JAIR con Motor Local gratuito',
      'CRM, catálogo, seguimientos y automatizaciones locales (IndexedDB)',
      'Exportación e importación de copias de seguridad JSON/CSV',
      'Sin límites artificiales ni bloqueos durante el desarrollo',
    ],
    recommendedLimitLabel: 'Ilimitado en almacenamiento local',
    isActiveNow: true,
  },
  {
    id: 'crecimiento_opcional',
    name: 'Servicios adicionales (opcional)',
    priceLabel: 'Configurable',
    description: 'Para pequeños negocios que deseen acompañamiento de implementación y canales oficiales.',
    features: [
      'Acompañamiento para conectar WhatsApp Business Cloud API',
      'Diseño de guiones comerciales y base de preguntas frecuentes',
      'Sincronización en nube opcional (Firebase o Supabase)',
      'Soporte consultivo por el equipo JAIRRESTAURA',
    ],
    recommendedLimitLabel: 'Según negocio configurado',
    isActiveNow: false,
  },
  {
    id: 'empresarial_opcional',
    name: 'Operación multi-negocio',
    priceLabel: 'A medida',
    description: 'Para agencias, redes comerciales o ministerios que administran varios negocios.',
    features: [
      'Múltiples espacios comerciales independientes',
      'Roles y permisos configurables por equipo',
      'Integración con Make, webhooks verificados y BI',
      'Configuración de motores locales propios (Ollama / KoboldCpp)',
    ],
    recommendedLimitLabel: 'Escalabilidad modular',
    isActiveNow: false,
  },
];

export const LEAD_STATUS_LABELS: Record<string, string> = {
  nuevo: 'Nuevo',
  prospecto: 'Prospecto',
  interesado: 'Interesado',
  negociacion: 'En negociación',
  cliente: 'Cliente',
  recuperacion: 'En recuperación',
};

export const CHANNEL_LABELS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  messenger: 'Messenger',
  web: 'Web',
  correo: 'Correo',
  simulacion: 'Prueba local',
};

export const TRIGGER_LABELS: Record<string, string> = {
  mensaje_recibido: 'Llega un mensaje',
  consulta_producto: 'Pregunta por un producto',
  interes_detectado: 'Manifiesta interés',
  no_compra: 'No concreta la compra',
  pago_confirmado: 'Se confirma un pago',
  intervencion_humana: 'Requiere atención humana',
};

export const ACTION_LABELS: Record<string, string> = {
  responder_ia: 'SELLER responde',
  presentar_catalogo: 'Presenta información del catálogo',
  registrar_prospecto: 'Registra prospecto en CRM',
  programar_seguimiento: 'Programa seguimiento',
  registrar_venta: 'Registra la venta',
  notificar_administrador: 'Notifica al administrador',
};

export const ENGINE_LABELS: Record<string, string> = {
  auto: 'Automático (Gemini o Motor Local)',
  gemini: 'Gemini (Servidor)',
  local: 'Motor Local (Base de conocimientos)',
  ollama: 'Ollama (Local)',
  koboldcpp: 'KoboldCpp (Local)',
  custom: 'API Compatible',
};

export const INTENT_LABELS: Record<string, string> = {
  saludo: 'saludo',
  consulta_producto: 'consulta producto',
  consulta_servicio: 'consulta servicio',
  recomendacion: 'recomendación',
  comparacion: 'comparación',
  consulta_precio: 'consulta precio',
  consulta_planes: 'consulta planes',
  consulta_detalle: 'consulta detalle',
  consulta_pago: 'consulta pago',
  contratacion: 'contratación',
  objecion: 'objeción',
  pregunta_frecuente: 'pregunta frecuente',
  datos_contacto: 'datos de contacto',
  solicitud_humana: 'solicitud humana',
  producto_inexistente: 'no registrado',
  consulta_general: 'consulta general',
};

export function formatMoney(amount: number, currency = 'COP'): string {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'COP' || currency === 'CLP' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString('es-CO')} ${currency}`;
  }
}

export function formatDateShort(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' });
}

export function safeExternalUrl(url: string): string | null {
  if (!url?.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.toString();
    return null;
  } catch {
    return null;
  }
}
