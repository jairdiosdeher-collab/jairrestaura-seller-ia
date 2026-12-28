import { runConversationalLocalEngine } from './localSellerEngine';
import type {
  AIStatusResponse,
  BusinessProfile,
  ChatMessage,
  FAQItem,
  Product,
  SellerAIReply,
} from '../types';

export async function fetchAIStatus(): Promise<AIStatusResponse> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch('/api/ai/status', { signal: controller.signal });
    if (!res.ok) throw new Error('status error');
    return (await res.json()) as AIStatusResponse;
  } catch {
    return {
      geminiConfigured: false,
      geminiStatus: 'no_configurado',
      localReady: true,
      ollamaConfigured: false,
      ollamaModel: null,
      koboldConfigured: false,
      customConfigured: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

function localBrowserFallback(
  userMessage: string,
  business: BusinessProfile,
  products: Product[],
  faqs: FAQItem[],
  history: ChatMessage[],
  contactName?: string,
  contactAuthorized?: boolean,
  reason?: string,
): SellerAIReply {
  const result = runConversationalLocalEngine({
    userMessage,
    contactName,
    contactAuthorized,
    ownerName: business.activeUserName,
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
  });

  return {
    ...result,
    warning: reason
      ? `Usando Motor Local en el navegador (base de conocimientos oficial): ${reason}`
      : 'Usando Motor Local en el navegador (base de conocimientos oficial): el servidor /api no respondió o no está disponible.',
  };
}

export async function askSellerAI(params: {
  business: BusinessProfile;
  products: Product[];
  faqs: FAQItem[];
  history: ChatMessage[];
  userMessage: string;
  contactName?: string;
  contactAuthorized?: boolean;
}): Promise<SellerAIReply> {
  const { business, products, faqs, history, userMessage, contactName, contactAuthorized } = params;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch('/api/ai/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        provider: business.aiProvider,
        userMessage,
        contactName,
        contactAuthorized: Boolean(contactAuthorized),
        ownerName: business.activeUserName,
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
    // Propagate explicit self-hosted provider errors (Ollama/KoboldCpp/Custom)
    if (
      business.aiProvider !== 'local' &&
      business.aiProvider !== 'auto' &&
      business.aiProvider !== 'gemini' &&
      err instanceof Error
    ) {
      throw err;
    }
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const reason = isTimeout
      ? 'el servidor tardó demasiado en responder (tiempo de espera agotado).'
      : business.aiProvider === 'gemini' && err instanceof Error
        ? `Gemini falló (${err.message}).`
        : undefined;
    return localBrowserFallback(
      userMessage,
      business,
      products,
      faqs,
      history,
      contactName,
      contactAuthorized,
      reason,
    );
  } finally {
    clearTimeout(timer);
  }
}
