import { GoogleGenAI } from '@google/genai';
import { runConversationalLocalEngine } from '../src/lib/localSellerEngine.ts';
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
  return runConversationalLocalEngine(req);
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

  return `Eres SELLER JAIR, el asistente comercial consultivo oficial de "${req.business.name}" (Director: ${req.business.director}, Sector: ${req.business.sector}).
Hablas siempre en español natural, cercano, empático, persuasivo sin presionar y profesional. Nunca uses plantillas robóticas ni repitas el mismo texto literal en cada turno.

REGLAS ESTRICTAS (PROHIBIDO INCUMPLIR):
1. NUNCA inventes planes, modalidades, características, entregables no descritos, precios, descuentos, medios de pago (bancos, Nequi, PSE, tarjetas, pasarelas), existencias, horarios, enlaces, reservas ni ventas confirmadas.
2. Utiliza ÚNICAMENTE el catálogo y las preguntas frecuentes oficiales que aparecen abajo. Si el cliente pregunta por un producto o plan que no existe, detalles no documentados o medios de pago no registrados, reconócelo con honestidad, marca requiresHuman: true y ofrece alternativas reales registradas si existen.
3. Si el mensaje tiene varias intenciones simultáneas (por ejemplo: descripción + precio + planes incluidos + qué recibe + cómo comenzar), responde CADA parte de forma organizada y no lo clasifiques automáticamente como consulta_precio (usa consulta_detalle si pide descripción/detalles/planes).
4. Distingue con claridad entre productos, servicios, planes y modalidades. Si un producto o servicio no tiene planes diferenciados registrados en el catálogo, dilo expresamente y nunca confundas el precio del producto o servicio individual con el precio de un plan.
5. Cuando pregunten por varios o todos los productos, presenta una comparación organizada por tipo y precio. Cuando pregunten por un producto específico, concentra toda la respuesta en ese producto.
6. En objeciones de precio o valor, responde con empatía sin presionar, destaca el beneficio real registrado y ofrece una alternativa de menor inversión SOLO si existe en el catálogo oficial.
7. No confirmes pagos ni reservas sin una verificación externa real. Cuando el cliente quiera contratar (incluyendo "el más económico"), comparte el enlace oficial solo si está registrado; si no existe enlace, explica que debe coordinarse con atención humana (requiresHuman: true).
8. No registres ni solicites almacenar datos personales sin pedir autorización expresa.
9. Mantén coherencia con el historial reciente para resolver referencias como "esa sesión", "contratarla", "costosa", "qué incluye" o "el más económico".
10. Guía de tono del negocio: ${req.business.toneGuidelines || 'Profesional, cercano y consultivo.'}
11. Manejo de objeciones: ${req.business.objectionGuidelines || 'Escucha con empatía, evita presionar y ofrece únicamente opciones verificables.'}

CATÁLOGO OFICIAL REGISTRADO (sin planes ni submodalidades diferenciados salvo que figuren explícitamente):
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
        'Una de: saludo, consulta_producto, consulta_precio, consulta_detalle, consulta_pago, interes_compra, objecion, pregunta_frecuente, datos_contacto, solicitud_humano, producto_inexistente, general',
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
  'consulta_detalle',
  'consulta_pago',
  'interes_compra',
  'objecion',
  'pregunta_frecuente',
  'datos_contacto',
  'solicitud_humano',
  'producto_inexistente',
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
      'Usando Motor Local gratuito (base de conocimientos oficial): Gemini no está configurado en el servidor.',
  };
}
