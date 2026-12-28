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
  history: ChatMessage[],
  contactName?: string,
): SellerAIReply {
  const result = runConversationalLocalEngine({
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
  });

  return {
    ...result,
    warning:
      'Usando Motor Local en el navegador (base de conocimientos oficial): el servidor no respondió.',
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
    return localBrowserFallback(userMessage, business, products, faqs, history, contactName);
  }
}
