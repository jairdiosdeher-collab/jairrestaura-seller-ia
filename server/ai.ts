import { GoogleGenAI } from '@google/genai';
import type { AIProvider, AIStatusResponse, SellerAIReply } from '../src/types.ts';

interface CatalogSnippet {
  id: string;
  name: string;
  type: 'producto' | 'servicio';
  category: string;
  description: string;
  price: number;
  currency: string;
  stock: number | null;
  available: boolean;
  promotion: string;
  purchaseUrl: string;
}

interface FAQSnippet {
  question: string;
  answer: string;
  category: string;
}

interface HistorySnippet {
  sender: 'cliente' | 'seller' | 'humano' | 'sistema';
  text: string;
}

export interface SellerChatRequest {
  provider: AIProvider;
  userMessage: string;
  history: HistorySnippet[];
  business: {
    name: string;
    director: string;
    sector: string;
    currency: string;
    toneGuidelines: string;
    objectionGuidelines: string;
    welcomeMessage: string;
  };
  catalog: CatalogSnippet[];
  faqs: FAQSnippet[];
  contactName?: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function isValidEnvHttpUrl(raw?: string): string | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (parsed.hostname === '169.254.169.254') return null;
    return parsed.origin + parsed.pathname.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function getAIStatus(): AIStatusResponse {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const ollamaUrl = isValidEnvHttpUrl(process.env.OLLAMA_BASE_URL);
  const koboldUrl = isValidEnvHttpUrl(process.env.KOBOLDCPP_BASE_URL);
  const customUrl = isValidEnvHttpUrl(process.env.CUSTOM_AI_BASE_URL);

  return {
    geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    localReady: true,
    ollamaConfigured: Boolean(ollamaUrl),
    ollamaModel: ollamaUrl ? (process.env.OLLAMA_MODEL?.trim() || 'llama3.2') : null,
    koboldConfigured: Boolean(koboldUrl),
    customConfigured: Boolean(customUrl && process.env.CUSTOM_AI_API_KEY?.trim()),
  };
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function extractContactData(text: string) {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+?\d[\d\s\-()]{6,16}\d)/);
  const nameMatch = text.match(/(?:me llamo|soy|mi nombre es)\s+([A-ZÁÉÍÓÚÑa-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑa-záéíóúñ]+)?)/i);
  return {
    detectedEmail: emailMatch?.[0],
    detectedPhone: phoneMatch?.[0]?.trim(),
    detectedName: nameMatch?.[1]?.trim(),
  };
}

export function runLocalKnowledgeEngine(req: SellerChatRequest): SellerAIReply {
  const q = normalize(req.userMessage);
  const words = q.split(/\s+/).filter((w) => w.length > 2);
  const extracted = extractContactData(req.userMessage);

  // Match catalog strictly from real records
  const scoredProducts = req.catalog
    .map((p) => {
      const hay = normalize(`${p.name} ${p.category} ${p.description} ${p.type}`);
      let score = 0;
      for (const w of words) {
        if (hay.includes(w)) score += normalize(p.name).includes(w) ? 3 : 1;
      }
      if (q.includes(normalize(p.name))) score += 5;
      return { product: p, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const matchedProducts = scoredProducts.slice(0, 3).map((x) => x.product);

  // Match FAQs
  const scoredFaqs = req.faqs
    .map((f) => {
      const hay = normalize(`${f.question} ${f.answer} ${f.category}`);
      let score = 0;
      for (const w of words) {
        if (hay.includes(w)) score += normalize(f.question).includes(w) ? 3 : 1;
      }
      return { faq: f, score };
    })
    .filter((item) => item.score >= 2)
    .sort((a, b) => b.score - a.score);

  const wantsHuman =
    /(humano|persona real|asesor|hablar con alguien|llamar|jair|director|queja|reclamo|urgente|soporte humano)/.test(q);
  const isGreeting = /^(hola|buenos dias|buenas tardes|buenas noches|buenas|saludos|que tal|hey)\b/.test(q) && words.length <= 5;
  const asksPrice = /(precio|cuesta|costo|valor|tarifa|cuanto|vale|promocion|descuento|plan|pagar|pago)/.test(q);
  const showsBuyIntent = /(comprar|adquirir|quiero|me interesa|inscribir|reservar|agendar|contratar|lo llevo|empezar|listo para)/.test(q);
  const hasObjection = /(caro|costoso|no tengo|pensarlo|despues|mas tarde|duda|confianza|no se|garantia|tiempo)/.test(q);
  const asksCatalog = /(catalogo|productos|servicios|que ofrecen|que tienen|que venden|opciones|lista)/.test(q);
  const greetingName = req.contactName && req.contactName !== 'Visitante' ? `, ${req.contactName}` : '';

  if (wantsHuman) {
    return {
      reply: `Con mucho gusto${greetingName}. He marcado esta conversación para atención humana prioritaria con el equipo de ${req.business.name}. Mientras te conectamos, si deseas puedes dejarme tu nombre, teléfono o correo autorizado y el motivo exacto de tu consulta para que puedan ayudarte más rápido.`,
      engineUsed: 'local',
      intent: 'solicitud_humano',
      matchedProductIds: matchedProducts.map((p) => p.id),
      shouldCaptureLead: true,
      suggestedFollowUpReason: 'Atención humana solicitada por el cliente',
      requiresHuman: true,
      ...extracted,
    };
  }

  if (extracted.detectedEmail || extracted.detectedPhone) {
    return {
      reply: `Gracias por compartir tus datos${extracted.detectedName ? `, ${extracted.detectedName}` : greetingName}. Solo los utilizaremos con tu autorización para dar seguimiento a tu solicitud en ${req.business.name}. ¿Qué producto, servicio o información específica te gustaría revisar ahora?`,
      engineUsed: 'local',
      intent: 'datos_contacto',
      matchedProductIds: matchedProducts.map((p) => p.id),
      shouldCaptureLead: true,
      suggestedFollowUpReason: 'Cliente compartió datos de contacto',
      requiresHuman: false,
      ...extracted,
    };
  }

  if (scoredFaqs.length > 0 && !showsBuyIntent && !asksPrice) {
    const topFaq = scoredFaqs[0].faq;
    return {
      reply: `${topFaq.answer}\n\n¿Te gustaría que revisemos alguna opción de nuestro catálogo o prefieres que un asesor te acompañe?`,
      engineUsed: 'local',
      intent: 'pregunta_frecuente',
      matchedProductIds: matchedProducts.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  if (matchedProducts.length > 0) {
    const lines = matchedProducts.map((p) => {
      const disp = !p.available
        ? 'No disponible por el momento'
        : p.stock === null
          ? 'Disponible'
          : p.stock > 0
            ? `Disponible (${p.stock} en existencia)`
            : 'Agotado actualmente';
      const promo = p.promotion ? ` · Promoción: ${p.promotion}` : '';
      const link = p.purchaseUrl ? `\n   Enlace oficial: ${p.purchaseUrl}` : '';
      return `• ${p.name} (${p.type === 'servicio' ? 'Servicio' : 'Producto'}): ${p.price.toLocaleString('es-CO')} ${p.currency} — ${disp}${promo}\n   ${p.description}${link}`;
    });

    const intent: SellerAIReply['intent'] = showsBuyIntent
      ? 'interes_compra'
      : asksPrice
        ? 'consulta_precio'
        : 'consulta_producto';

    const closing = showsBuyIntent
      ? '\n\n¡Excelente elección! No confirmo pagos ni ventas automáticamente sin verificación. Para avanzar, ¿me autorizas registrar tus datos (nombre, teléfono o correo) para enviarte las instrucciones y programar el seguimiento?'
      : '\n\n¿Cuál de estas opciones se ajusta mejor a lo que necesitas hoy? Puedo ayudarte con dudas o conectarte con atención humana.';

    return {
      reply: `Esto es lo que tenemos registrado oficialmente en el catálogo de ${req.business.name}:\n\n${lines.join('\n\n')}${closing}`,
      engineUsed: 'local',
      intent,
      matchedProductIds: matchedProducts.map((p) => p.id),
      shouldCaptureLead: showsBuyIntent || asksPrice,
      suggestedFollowUpReason: showsBuyIntent
        ? 'Mostró intención de compra sobre un producto del catálogo'
        : asksPrice
          ? 'Consultó precio y requiere seguimiento comercial'
          : null,
      requiresHuman: false,
      ...extracted,
    };
  }

  if (hasObjection) {
    const guide = req.business.objectionGuidelines?.trim()
      ? req.business.objectionGuidelines.trim()
      : 'Entiendo perfectamente que quieras evaluarlo con calma. Prefiero darte información clara y transparente para que tomes la mejor decisión según tu presupuesto y momento.';
    return {
      reply: `${guide}\n\nSi quieres, puedo mostrarte nuestras opciones disponibles con precios exactos registrados o programar un recordatorio cuando prefieras retomarlo.`,
      engineUsed: 'local',
      intent: 'objecion',
      matchedProductIds: [],
      shouldCaptureLead: true,
      suggestedFollowUpReason: 'Presentó objeción; programar seguimiento consultivo',
      requiresHuman: false,
      ...extracted,
    };
  }

  if (asksCatalog || asksPrice) {
    const available = req.catalog.filter((p) => p.available);
    if (available.length === 0) {
      return {
        reply: `En este momento no hay productos o servicios publicados en el catálogo de ${req.business.name}, por lo que no voy a inventar precios ni existencias. ¿Deseas que transfiera tu consulta a atención humana para brindarte información oficial?`,
        engineUsed: 'local',
        intent: 'consulta_producto',
        matchedProductIds: [],
        shouldCaptureLead: true,
        suggestedFollowUpReason: 'Consultó catálogo vacío; requiere atención humana',
        requiresHuman: true,
        ...extracted,
      };
    }
    const list = available.slice(0, 5).map(
      (p) => `• ${p.name}: ${p.price.toLocaleString('es-CO')} ${p.currency}${p.promotion ? ` (${p.promotion})` : ''}`,
    );
    return {
      reply: `Estas son las opciones disponibles actualmente en ${req.business.name}:\n\n${list.join('\n')}\n\nDime sobre cuál deseas conocer los detalles completos o si buscas algo específico.`,
      engineUsed: 'local',
      intent: asksPrice ? 'consulta_precio' : 'consulta_producto',
      matchedProductIds: available.slice(0, 5).map((p) => p.id),
      shouldCaptureLead: asksPrice,
      suggestedFollowUpReason: asksPrice ? 'Solicitó lista de precios' : null,
      requiresHuman: false,
      ...extracted,
    };
  }

  if (isGreeting) {
    return {
      reply: `${req.business.welcomeMessage || `¡Hola${greetingName}! Soy SELLER JAIR, asistente comercial de ${req.business.name}.`}\n\nEstoy aquí para orientarte con información real de nuestros productos, servicios, precios y preguntas frecuentes. ¿En qué te puedo ayudar hoy?`,
      engineUsed: 'local',
      intent: 'saludo',
      matchedProductIds: [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  return {
    reply: `Gracias por escribirnos${greetingName}. Soy SELLER JAIR de ${req.business.name}. No cuento con un dato exacto registrado sobre esa consulta y prefiero nunca inventar precios, existencias ni condiciones.\n\nPuedo mostrarte nuestro catálogo actual, responder preguntas frecuentes o pasar tu mensaje al equipo humano. ¿Qué prefieres?`,
    engineUsed: 'local',
    intent: 'general',
    matchedProductIds: [],
    shouldCaptureLead: false,
    suggestedFollowUpReason: null,
    requiresHuman: false,
    ...extracted,
  };
}

function buildSystemInstruction(req: SellerChatRequest): string {
  const catalogBlock =
    req.catalog.length > 0
      ? req.catalog
          .map(
            (p) =>
              `- ID:${p.id} | Nombre: ${p.name} | Tipo: ${p.type} | Categoría: ${p.category} | Precio REAL: ${p.price} ${p.currency} | Disponible: ${p.available ? 'Sí' : 'No'} | Stock: ${p.stock === null ? 'Ilimitado/Servicio' : p.stock} | Promo: ${p.promotion || 'Ninguna'} | Enlace: ${p.purchaseUrl || 'No definido'} | Descripción: ${p.description}`,
          )
          .join('\n')
      : '(CATÁLOGO VACÍO: No inventes ningún producto ni precio.)';

  const faqBlock =
    req.faqs.length > 0
      ? req.faqs.map((f) => `- P: ${f.question}\n  R: ${f.answer}`).join('\n')
      : '(Sin preguntas frecuentes registradas.)';

  return `Eres SELLER JAIR, el asistente comercial inteligente oficial de "${req.business.name}" (Director: ${req.business.director}, Sector: ${req.business.sector}).
Hablas siempre en español natural, amable, persuasivo, ético y profesional.

REGLAS ESTRICTAS (PROHIBIDO INCUMPLIR):
1. NUNCA inventes precios, productos, servicios, descuentos, existencias, horarios, enlaces, pagos confirmados ni ventas cerradas.
2. Utiliza ÚNICAMENTE el catálogo y las preguntas frecuentes oficiales que aparecen abajo. Si algo no está listado, dilo con honestidad y ofrece transferir a un asesor humano.
3. No prometas ni confirmes pagos recibidos. Si el cliente quiere comprar, orienta el proceso y solicita autorización para registrar sus datos y dar seguimiento.
4. Respeta siempre la privacidad y pide consentimiento antes de guardar datos personales o enviar seguimientos.
5. Mantén respuestas claras, concisas y útiles (idealmente 2 a 5 frases o viñetas limpias).
6. Guía de tono del negocio: ${req.business.toneGuidelines || 'Profesional, cercano y consultivo.'}
7. Manejo de objeciones: ${req.business.objectionGuidelines || 'Escucha con empatía, resalta valor real y ofrece opciones verificables.'}

CATÁLOGO OFICIAL REGISTRADO:
${catalogBlock}

PREGUNTAS FRECUENTES OFICIALES:
${faqBlock}`;
}

const REPLY_JSON_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string', description: 'Respuesta natural en español para el cliente.' },
    intent: {
      type: 'string',
      description:
        'Una de: saludo, consulta_producto, consulta_precio, interes_compra, objecion, pregunta_frecuente, datos_contacto, solicitud_humano, general',
    },
    matchedProductIds: {
      type: 'array',
      items: { type: 'string' },
      description: 'IDs exactos de productos del catálogo mencionados.',
    },
    shouldCaptureLead: { type: 'boolean' },
    suggestedFollowUpReason: { type: 'string' },
    requiresHuman: { type: 'boolean' },
  },
  required: ['reply', 'intent', 'matchedProductIds', 'shouldCaptureLead', 'requiresHuman'],
} as const;

const VALID_INTENTS = new Set<SellerAIReply['intent']>([
  'saludo',
  'consulta_producto',
  'consulta_precio',
  'interes_compra',
  'objecion',
  'pregunta_frecuente',
  'datos_contacto',
  'solicitud_humano',
  'general',
]);

async function runGeminiEngine(req: SellerChatRequest): Promise<SellerAIReply> {
  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('La clave de Gemini no está configurada en el servidor.');
  }

  const historyText = req.history
    .slice(-10)
    .map((m) => `${m.sender === 'cliente' ? 'Cliente' : 'SELLER JAIR'}: ${m.text}`)
    .join('\n');

  const prompt = `${historyText ? `Historial reciente:\n${historyText}\n\n` : ''}Mensaje actual del cliente (${req.contactName || 'Visitante'}): ${req.userMessage}

Analiza la intención y responde siguiendo estrictamente el catálogo oficial y las reglas de veracidad.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction: buildSystemInstruction(req),
    store: false,
    generation_config: {
      thinking_level: 'low',
    },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: REPLY_JSON_SCHEMA as unknown as Record<string, unknown>,
    },
  });

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini no devolvió contenido en esta respuesta.');
  }

  const parsed = JSON.parse(raw) as {
    reply?: string;
    intent?: string;
    matchedProductIds?: string[];
    shouldCaptureLead?: boolean;
    suggestedFollowUpReason?: string;
    requiresHuman?: boolean;
  };

  const validCatalogIds = new Set(req.catalog.map((p) => p.id));
  const safeMatched = Array.isArray(parsed.matchedProductIds)
    ? parsed.matchedProductIds.filter((id) => validCatalogIds.has(id))
    : [];
  const extracted = extractContactData(req.userMessage);
  const safeIntent = VALID_INTENTS.has(parsed.intent as SellerAIReply['intent'])
    ? (parsed.intent as SellerAIReply['intent'])
    : 'general';

  return {
    reply: parsed.reply || 'No se pudo redactar la respuesta en este momento.',
    engineUsed: 'gemini',
    intent: safeIntent,
    matchedProductIds: safeMatched,
    shouldCaptureLead: Boolean(parsed.shouldCaptureLead || extracted.detectedEmail || extracted.detectedPhone),
    suggestedFollowUpReason: parsed.suggestedFollowUpReason?.trim() || null,
    requiresHuman: Boolean(parsed.requiresHuman),
    ...extracted,
  };
}

async function runOllamaEngine(req: SellerChatRequest): Promise<SellerAIReply> {
  const baseUrl = isValidEnvHttpUrl(process.env.OLLAMA_BASE_URL);
  if (!baseUrl) {
    throw new Error('Ollama no está configurado en el servidor (variable OLLAMA_BASE_URL).');
  }
  const model = process.env.OLLAMA_MODEL?.trim() || 'llama3.2';
  const res = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        { role: 'system', content: buildSystemInstruction(req) },
        ...req.history.slice(-8).map((m) => ({
          role: m.sender === 'cliente' ? 'user' : 'assistant',
          content: m.text,
        })),
        { role: 'user', content: req.userMessage },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Ollama respondió con código HTTP ${res.status}.`);
  }
  const data = (await res.json()) as { message?: { content?: string } };
  const localMeta = runLocalKnowledgeEngine(req);
  return {
    ...localMeta,
    reply: data.message?.content?.trim() || localMeta.reply,
    engineUsed: 'ollama',
  };
}

async function runKoboldEngine(req: SellerChatRequest): Promise<SellerAIReply> {
  const baseUrl = isValidEnvHttpUrl(process.env.KOBOLDCPP_BASE_URL);
  if (!baseUrl) {
    throw new Error('KoboldCpp no está configurado en el servidor (variable KOBOLDCPP_BASE_URL).');
  }
  const prompt = `${buildSystemInstruction(req)}\n\nCliente: ${req.userMessage}\nSELLER JAIR:`;
  const res = await fetch(`${baseUrl}/api/v1/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, max_length: 280 }),
  });
  if (!res.ok) {
    throw new Error(`KoboldCpp respondió con código HTTP ${res.status}.`);
  }
  const data = (await res.json()) as { results?: Array<{ text?: string }> };
  const localMeta = runLocalKnowledgeEngine(req);
  return {
    ...localMeta,
    reply: data.results?.[0]?.text?.trim() || localMeta.reply,
    engineUsed: 'koboldcpp',
  };
}

async function runCustomOpenAICompatibleEngine(req: SellerChatRequest): Promise<SellerAIReply> {
  const baseUrl = isValidEnvHttpUrl(process.env.CUSTOM_AI_BASE_URL);
  const apiKey = process.env.CUSTOM_AI_API_KEY?.trim();
  const model = process.env.CUSTOM_AI_MODEL?.trim() || 'gpt-4o-mini';
  if (!baseUrl || !apiKey) {
    throw new Error('La API compatible no está configurada en el servidor (CUSTOM_AI_BASE_URL / CUSTOM_AI_API_KEY).');
  }
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: buildSystemInstruction(req) },
        ...req.history.slice(-8).map((m) => ({
          role: m.sender === 'cliente' ? 'user' : 'assistant',
          content: m.text,
        })),
        { role: 'user', content: req.userMessage },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`El proveedor API compatible respondió con HTTP ${res.status}.`);
  }
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const localMeta = runLocalKnowledgeEngine(req);
  return {
    ...localMeta,
    reply: data.choices?.[0]?.message?.content?.trim() || localMeta.reply,
    engineUsed: 'custom',
  };
}

export async function generateSellerReply(req: SellerChatRequest): Promise<SellerAIReply> {
  const status = getAIStatus();

  if (req.provider === 'local') {
    return runLocalKnowledgeEngine(req);
  }

  if (req.provider === 'ollama') {
    return runOllamaEngine(req);
  }

  if (req.provider === 'koboldcpp') {
    return runKoboldEngine(req);
  }

  if (req.provider === 'custom') {
    return runCustomOpenAICompatibleEngine(req);
  }

  if (req.provider === 'gemini') {
    return runGeminiEngine(req);
  }

  // 'auto': prefer server-side Gemini when available; fall back honestly to Local KB if no server key exists
  if (status.geminiConfigured) {
    return runGeminiEngine(req);
  }

  const localRes = runLocalKnowledgeEngine(req);
  return {
    ...localRes,
    warning:
      'Respondiendo con el Motor Local (base de conocimientos) porque Gemini no tiene clave activa en el servidor.',
  };
}
