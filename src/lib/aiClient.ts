import type {
  AIStatusResponse,
  BusinessProfile,
  ChatMessage,
  FAQItem,
  Product,
  SellerAIReply,
} from '../types';

export async function fetchAIStatus(): Promise<AIStatusResponse> {
  try {
    const res = await fetch('/api/ai/status');
    if (!res.ok) throw new Error('status error');
    return (await res.json()) as AIStatusResponse;
  } catch {
    return {
      geminiConfigured: false,
      localReady: true,
      ollamaConfigured: false,
      ollamaModel: null,
      koboldConfigured: false,
      customConfigured: false,
    };
  }
}

function localBrowserFallback(
  userMessage: string,
  business: BusinessProfile,
  products: Product[],
  faqs: FAQItem[],
): SellerAIReply {
  const q = userMessage
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const matched = products.filter((p) => {
    const hay = `${p.name} ${p.category} ${p.description}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return q.split(/\s+/).some((w) => w.length > 3 && hay.includes(w));
  });

  if (matched.length > 0) {
    const summary = matched
      .slice(0, 3)
      .map(
        (p) =>
          `• ${p.name}: ${p.price.toLocaleString('es-CO')} ${p.currency} (${p.available ? 'Disponible' : 'No disponible'})`,
      )
      .join('\n');
    return {
      reply: `Información oficial en caché local de ${business.name}:\n\n${summary}\n\n¿Deseas más detalles o dejar tus datos autorizados para seguimiento?`,
      engineUsed: 'local',
      intent: 'consulta_producto',
      matchedProductIds: matched.slice(0, 3).map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Consulta en modo sin conexión',
      requiresHuman: false,
      warning: 'Respuesta generada en el navegador porque el servidor no estuvo disponible.',
    };
  }

  const faqHit = faqs.find((f) => {
    const fq = f.question
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    return q.split(/\s+/).some((w) => w.length > 3 && fq.includes(w));
  });

  if (faqHit) {
    return {
      reply: faqHit.answer,
      engineUsed: 'local',
      intent: 'pregunta_frecuente',
      matchedProductIds: [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      warning: 'Respuesta generada en el navegador (base de conocimientos local).',
    };
  }

  return {
    reply: `Hola, soy SELLER JAIR de ${business.name}. En este momento respondo en modo local sin conexión y no inventaré precios ni existencias. Puedes consultar el catálogo registrado o intentarlo nuevamente cuando haya conexión.`,
    engineUsed: 'local',
    intent: 'general',
    matchedProductIds: [],
    shouldCaptureLead: false,
    suggestedFollowUpReason: null,
    requiresHuman: false,
    warning: 'Sin conexión al servidor; usando modo local del navegador.',
  };
}

export async function askSellerAI(params: {
  business: BusinessProfile;
  products: Product[];
  faqs: FAQItem[];
  history: ChatMessage[];
  userMessage: string;
  contactName?: string;
}): Promise<SellerAIReply> {
  const { business, products, faqs, history, userMessage, contactName } = params;

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: business.aiProvider,
        userMessage,
        contactName,
        history: history.slice(-10).map((m) => ({ sender: m.sender, text: m.text })),
        business: {
          name: business.name,
          director: business.director,
          sector: business.sector,
          currency: business.currency,
          toneGuidelines: business.toneGuidelines,
          objectionGuidelines: business.objectionGuidelines,
          welcomeMessage: business.welcomeMessage,
        },
        catalog: products.map((p) => ({
          id: p.id,
          name: p.name,
          type: p.type,
          category: p.category,
          description: p.description,
          price: p.price,
          currency: p.currency,
          stock: p.stock,
          available: p.available,
          promotion: p.promotion,
          purchaseUrl: p.purchaseUrl,
        })),
        faqs: faqs.map((f) => ({
          question: f.question,
          answer: f.answer,
          category: f.category,
        })),
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || `Error del servidor (${res.status}).`);
    }

    return (await res.json()) as SellerAIReply;
  } catch (err) {
    // Propagate explicit provider configuration errors (e.g. user specifically picked Gemini/Ollama)
    if (business.aiProvider !== 'local' && business.aiProvider !== 'auto' && err instanceof Error) {
      throw err;
    }
    return localBrowserFallback(userMessage, business, products, faqs);
  }
}
