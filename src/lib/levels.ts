import type { WorkspaceState } from '../types';

export interface LevelProgressMetric {
  label: string;
  current: number;
  target: number;
  met: boolean;
}

export interface GrowthLevel {
  id: 'junior' | 'medium' | 'senior' | 'pro' | 'leyenda' | 'empresario';
  name: string;
  subtitle: string;
  objective: string;
  recommendations: string[];
  requirements: LevelProgressMetric[];
  unlocked: boolean;
  progressPercent: number;
}

export function computeGrowthLevels(state: WorkspaceState, businessId: string): GrowthLevel[] {
  const realContacts = state.contacts.filter((c) => c.businessId === businessId);
  const realProducts = state.products.filter((p) => p.businessId === businessId);
  const realConversations = state.conversations.filter((c) => c.businessId === businessId && !c.isDemo);
  const realFollowUps = state.followUps.filter((f) => f.businessId === businessId);
  const completedFollowUps = realFollowUps.filter((f) => f.status === 'enviado' || f.status === 'recuperado');
  const activeAutomations = state.automations.filter((a) => a.businessId === businessId && a.enabled);
  const realSales = state.sales.filter((s) => s.businessId === businessId && !s.isDemo && s.status === 'confirmada');
  const campaignsCount = state.campaigns.filter((c) => c.businessId === businessId).length;
  const businessesCount = state.businesses.length;
  const revenueTotal = realSales.reduce((acc, s) => acc + s.amount, 0);

  const build = (
    def: Omit<GrowthLevel, 'unlocked' | 'progressPercent'>,
  ): GrowthLevel => {
    const reqs = def.requirements.map((r) => ({ ...r, met: r.current >= r.target }));
    const ratio =
      reqs.reduce((sum, r) => sum + Math.min(1, r.target === 0 ? 1 : r.current / r.target), 0) /
      Math.max(1, reqs.length);
    return {
      ...def,
      requirements: reqs,
      unlocked: reqs.every((r) => r.met),
      progressPercent: Math.round(ratio * 100),
    };
  };

  return [
    build({
      id: 'junior',
      name: 'JUNIOR',
      subtitle: 'Primeras ventas y primeros clientes',
      objective: 'Estructurar tu catálogo oficial y comenzar a registrar contactos reales y tu primera venta confirmada.',
      recommendations: [
        'Revisa o edita al menos 3 productos o servicios con precios reales en Catálogo.',
        'Registra tus primeros contactos autorizados desde el CRM o el formulario comercial.',
        'Confirma tu primera venta real para habilitar indicadores verificables.',
      ],
      requirements: [
        { label: 'Productos o servicios', current: realProducts.length, target: 3, met: false },
        { label: 'Contactos en CRM', current: realContacts.length, target: 3, met: false },
        { label: 'Ventas confirmadas', current: realSales.length, target: 1, met: false },
      ],
    }),
    build({
      id: 'medium',
      name: 'MEDIUM',
      subtitle: 'Organización comercial y seguimiento',
      objective: 'Atender conversaciones de forma ordenada y mantener seguimientos constantes a quienes no compran de inmediato.',
      recommendations: [
        'Centraliza tus conversaciones reales en el Centro de conversaciones.',
        'Programa recordatorios respetuosos para cada cliente interesado.',
        'Alcanza tus primeros 10 contactos clasificados por estado comercial.',
      ],
      requirements: [
        { label: 'Contactos en CRM', current: realContacts.length, target: 10, met: false },
        { label: 'Conversaciones registradas', current: realConversations.length, target: 5, met: false },
        { label: 'Seguimientos creados', current: realFollowUps.length, target: 3, met: false },
        { label: 'Ventas confirmadas', current: realSales.length, target: 3, met: false },
      ],
    }),
    build({
      id: 'senior',
      name: 'SENIOR',
      subtitle: 'Automatización de procesos',
      objective: 'Operar con reglas automáticas activas y recuperar oportunidades comerciales pendientes.',
      recommendations: [
        'Mantén activas las 6 reglas base en el módulo Automatizaciones.',
        'Completa seguimientos efectivos marcando recuperaciones reales.',
        'Consolida un historial verificable de al menos 10 ventas confirmadas.',
      ],
      requirements: [
        { label: 'Automatizaciones activas', current: activeAutomations.length, target: 5, met: false },
        { label: 'Seguimientos completados', current: completedFollowUps.length, target: 5, met: false },
        { label: 'Ventas confirmadas', current: realSales.length, target: 10, met: false },
      ],
    }),
    build({
      id: 'pro',
      name: 'PRO',
      subtitle: 'Optimización y crecimiento de ventas',
      objective: 'Escalar campañas autorizadas, optimizar conversión y sostener un flujo constante de ingresos.',
      recommendations: [
        'Crea campañas segmentadas únicamente para contactos con consentimiento.',
        'Analiza en Analítica los productos más consultados para mejorar tu oferta.',
        'Alcanza 30 contactos activos y 25 ventas confirmadas.',
      ],
      requirements: [
        { label: 'Campañas estructuradas', current: campaignsCount, target: 2, met: false },
        { label: 'Contactos en CRM', current: realContacts.length, target: 30, met: false },
        { label: 'Ventas confirmadas', current: realSales.length, target: 25, met: false },
      ],
    }),
    build({
      id: 'leyenda',
      name: 'LEYENDA',
      subtitle: 'Consolidación de marca y autoridad',
      objective: 'Establecer una operación confiable, con base sólida de clientes recurrentes e ingresos registrados.',
      recommendations: [
        'Fortalece tu base de preguntas frecuentes y guía de manejo de objeciones.',
        'Exporta copias de seguridad periódicas para proteger tu activo comercial.',
        'Supera 60 contactos y 50 ventas confirmadas en tu registro real.',
      ],
      requirements: [
        { label: 'Contactos en CRM', current: realContacts.length, target: 60, met: false },
        { label: 'Ventas confirmadas', current: realSales.length, target: 50, met: false },
        { label: 'Ingresos acumulados', current: revenueTotal, target: 5000000, met: false },
      ],
    }),
    build({
      id: 'empresario',
      name: 'EMPRESARIO',
      subtitle: 'Operación comercial escalable',
      objective: 'Gestionar múltiples líneas o negocios con procesos replicables, equipo y canales conectados.',
      recommendations: [
        'Crea un segundo negocio o unidad comercial desde Configuración.',
        'Conecta canales oficiales externos mediante webhooks verificados o APIs.',
        'Consolida más de 100 contactos y 100 ventas confirmadas verificables.',
      ],
      requirements: [
        { label: 'Negocios administrados', current: businessesCount, target: 2, met: false },
        { label: 'Contactos en CRM', current: realContacts.length, target: 100, met: false },
        { label: 'Ventas confirmadas', current: realSales.length, target: 100, met: false },
      ],
    }),
  ];
}
