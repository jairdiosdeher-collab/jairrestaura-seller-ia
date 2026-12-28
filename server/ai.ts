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
  contactAuthorized?: boolean;
  ownerName?: string;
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

const GEMINI_TIMEOUT_MS = 8000;
const EXTERNAL_AI_TIMEOUT_MS = 8000;

interface GeminiRuntimeHealth {
  status: 'disponible' | 'fallo_reciente';
  at: string;
}

let lastGeminiHealth: GeminiRuntimeHealth | null = null;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} excedió el tiempo de espera (${Math.round(timeoutMs / 1000)} s).`));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

export function sanitizeChatPayload(raw: unknown): SellerChatRequest | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const body = raw as Partial<SellerChatRequest>;
  if (typeof body.userMessage !== 'string' || !body.userMessage.trim()) return null;

  const allowedProviders = new Set<AIProvider>([
    'auto',
    'gemini',
    'local',
    'ollama',
    'koboldcpp',
    'custom',
  ]);
  const provider: AIProvider = allowedProviders.has(body.provider as AIProvider)
    ? (body.provider as AIProvider)
    : 'auto';

  return {
    provider,
    userMessage: body.userMessage.trim().slice(0, 2000),
    history: Array.isArray(body.history)
      ? body.history
          .slice(-12)
          .filter(
            (m): m is HistorySnippet =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof m.text === 'string' &&
              ['cliente', 'seller', 'humano', 'sistema'].includes(String(m.sender)),
          )
          .map((m) => ({
            sender: m.sender,
            text: m.text.slice(0, 1500),
          }))
      : [],
    business: {
      name: String(body.business?.name || 'JAIRRESTAURA SELLER IA').slice(0, 120),
      director: String(body.business?.director || 'Pastor Psicólogo Jair Hernández').slice(0, 120),
      sector: String(body.business?.sector || 'Servicios y Automatización Comercial').slice(0, 120),
      currency: String(body.business?.currency || 'COP').slice(0, 10),
      toneGuidelines: String(body.business?.toneGuidelines || '').slice(0, 600),
      objectionGuidelines: String(body.business?.objectionGuidelines || '').slice(0, 600),
      welcomeMessage: String(body.business?.welcomeMessage || '').slice(0, 400),
    },
    catalog: Array.isArray(body.catalog) ? body.catalog.slice(0, 50) : [],
    faqs: Array.isArray(body.faqs) ? body.faqs.slice(0, 40) : [],
    contactName: typeof body.contactName === 'string' ? body.contactName.slice(0, 80) : undefined,
    contactAuthorized: Boolean(body.contactAuthorized),
    ownerName: typeof body.ownerName === 'string' ? body.ownerName.slice(0, 120) : undefined,
  };
}

export function getAIStatus(): AIStatusResponse {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiConfigured = Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY');
  const ollamaUrl = isValidEnvHttpUrl(process.env.OLLAMA_BASE_URL);
  const koboldUrl = isValidEnvHttpUrl(process.env.KOBOLDCPP_BASE_URL);
  const customUrl = isValidEnvHttpUrl(process.env.CUSTOM_AI_BASE_URL);

  const geminiStatus: AIStatusResponse['geminiStatus'] = !geminiConfigured
    ? 'no_configurado'
    : lastGeminiHealth
      ? lastGeminiHealth.status
      : 'configurado_sin_verificar';

  return {
    geminiConfigured,
    geminiStatus,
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

  return `Eres SELLER JAIR, el asistente comercial consultivo oficial de "${req.business.name}" (Director/propietario: ${req.business.director}, Sector: ${req.business.sector}).
Hablas siempre en español natural, cercano, empático, persuasivo sin presionar y profesional. Nunca uses plantillas robóticas ni repitas el mismo texto literal en cada turno.

FLUJO CONSULTIVO OBLIGATORIO:
1. Comprende primero el problema o situación real que describe el cliente.
2. Identifica la necesidad comercial subyacente.
3. Clasifica la intención principal del mensaje actual (sin heredar la intención de turnos anteriores).
4. Consulta exclusivamente el catálogo y las preguntas frecuentes oficiales registrados abajo.
5. Si el cliente duda entre opciones o describe un problema sin nombrar un producto específico (por ejemplo, pierde ventas por no responder WhatsApp o no hacer seguimiento), NO selecciones automáticamente una guía o libro digital. Usa intent: "recomendacion", compara las opciones relevantes de servicio registradas (por ejemplo, Sesión de Diagnóstico Comercial vs Implementación Guiada Seller IA), justifica tu recomendación con recommendationReason y haz 1 o 2 preguntas para definir el siguiente paso.
6. Si pide diferencias entre dos elementos, usa intent: "comparacion" y compáralos con datos exactos registrados.
7. Si falta información para responder, reconócelo honestamente y marca requiresHuman: true.

REGLAS ESTRICTAS DE IDENTIDAD Y VERACIDAD (PROHIBIDO INCUMPLIR):
1. SEPARACIÓN DE IDENTIDAD: El propietario/director (${req.business.director}${req.ownerName ? ` / ${req.ownerName}` : ''}) NO es el cliente que escribe. Nunca saludes ni te dirijas al comprador usando el nombre del propietario o director. Solo usa el nombre del cliente si está autorizado explícitamente.
2. NUNCA inventes planes, modalidades, características, entregables no descritos, precios, descuentos, medios de pago (bancos, Nequi, PSE, tarjetas, pasarelas), existencias, horarios, enlaces, reservas ni ventas confirmadas.
3. NUNCA afirmes que la integración con WhatsApp Business Cloud API u otros canales externos 24/7 ya está conectada, incluida o garantizada automáticamente.
4. Utiliza ÚNICAMENTE el catálogo y las preguntas frecuentes oficiales que aparecen abajo. Si el cliente pregunta por un producto o plan que no existe (por ejemplo, "plan Premium"), reconócelo con honestidad, usa intent: "consulta_planes" o "producto_inexistente" (incluyendo la intención secundaria si corresponde), marca requiresHuman: true y ofrece alternativas reales registradas si existen.
5. Si el mensaje tiene varias intenciones simultáneas (ej.: descripción + precio + planes incluidos), responde CADA parte de forma organizada y reporta las demás en secondaryIntents.
6. Distingue con claridad entre productos, servicios, planes y modalidades. Si no hay planes diferenciados registrados, dilo expresamente.
7. No confirmes pagos ni reservas sin verificación externa real. Cuando el cliente quiera contratar, usa intent: "contratacion", comparte el enlace oficial solo si existe; si no existe enlace, explica que requiere coordinación humana (requiresHuman: true).
8. No registres ni solicites almacenar datos personales sin autorización expresa.
9. Guía de tono del negocio: ${req.business.toneGuidelines || 'Profesional, cercano y consultivo.'}
10. Manejo de objeciones: ${req.business.objectionGuidelines || 'Escucha con empatía, evita presionar y ofrece únicamente opciones verificables.'}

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
        'Una de: saludo, consulta_producto, consulta_servicio, recomendacion, comparacion, consulta_precio, consulta_planes, consulta_detalle, consulta_pago, contratacion, objecion, pregunta_frecuente, datos_contacto, solicitud_humana, producto_inexistente, consulta_general',
    },
    secondaryIntents: {
      type: 'array',
      items: { type: 'string' },
      description: 'Intenciones secundarias detectadas en el mensaje actual.',
    },
    contextUsed: {
      type: 'boolean',
      description: 'Indica si la respuesta usó el historial previo para resolver referencias.',
    },
    recommendationReason: {
      type: 'string',
      description: 'Justificación breve cuando intent es recomendacion.',
    },
    matchedProductIds: {
      type: 'array',
      items: { type: 'string' },
      description: 'IDs exactos de productos o servicios del catálogo mencionados o recomendados.',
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
  'consulta_servicio',
  'recomendacion',
  'comparacion',
  'consulta_precio',
  'consulta_planes',
  'consulta_detalle',
  'consulta_pago',
  'contratacion',
  'objecion',
  'pregunta_frecuente',
  'datos_contacto',
  'solicitud_humana',
  'producto_inexistente',
  'consulta_general',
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

  const safeCustomerLabel =
    req.contactAuthorized && req.contactName?.trim()
      ? req.contactName.trim()
      : 'Visitante';

  const prompt = `${historyText ? `Historial reciente (solo úsalo si el mensaje actual hace referencia a él):\n${historyText}\n\n` : ''}Mensaje actual del cliente (${safeCustomerLabel}): ${req.userMessage}

Analiza la intención del mensaje actual desde cero y responde siguiendo estrictamente el catálogo oficial, el flujo consultivo y las reglas de veracidad e identidad.`;

  const interaction = await withTimeout(
    ai.interactions.create({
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
    }),
    GEMINI_TIMEOUT_MS,
    'Gemini',
  );

  const raw = interaction.output_text?.trim();
  if (!raw) {
    throw new Error('Gemini no devolvió contenido en esta respuesta.');
  }

  const parsed = JSON.parse(raw) as {
    reply?: string;
    intent?: string;
    secondaryIntents?: string[];
    contextUsed?: boolean;
    recommendationReason?: string;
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
    : 'consulta_general';
  const safeSecondary = Array.isArray(parsed.secondaryIntents)
    ? Array.from(
        new Set(
          parsed.secondaryIntents.filter(
            (i): i is SellerAIReply['intent'] =>
              VALID_INTENTS.has(i as SellerAIReply['intent']) && i !== safeIntent,
          ),
        ),
      )
    : undefined;

  return {
    reply: parsed.reply || 'No se pudo redactar la respuesta en este momento.',
    engineUsed: 'gemini',
    intent: safeIntent,
    secondaryIntents: safeSecondary && safeSecondary.length > 0 ? safeSecondary : undefined,
    contextUsed: Boolean(parsed.contextUsed),
    recommendationReason: parsed.recommendationReason?.trim() || null,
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
    signal: AbortSignal.timeout(EXTERNAL_AI_TIMEOUT_MS),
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
    signal: AbortSignal.timeout(EXTERNAL_AI_TIMEOUT_MS),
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
    signal: AbortSignal.timeout(EXTERNAL_AI_TIMEOUT_MS),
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
    try {
      const res = await runGeminiEngine(req);
      lastGeminiHealth = { status: 'disponible', at: new Date().toISOString() };
      return res;
    } catch (err) {
      lastGeminiHealth = { status: 'fallo_reciente', at: new Date().toISOString() };
      const reason = err instanceof Error ? err.message : 'Error inesperado al consultar Gemini.';
      const localRes = runLocalKnowledgeEngine(req);
      return {
        ...localRes,
        warning: `Gemini no respondió (${reason}). Se utilizó el Motor Local gratuito basado en el catálogo oficial.`,
      };
    }
  }

  // 'auto': prefer server-side Gemini when available; fall back honestly to Local KB on absence or failure
  if (status.geminiConfigured) {
    try {
      const res = await runGeminiEngine(req);
      lastGeminiHealth = { status: 'disponible', at: new Date().toISOString() };
      return res;
    } catch (err) {
      lastGeminiHealth = { status: 'fallo_reciente', at: new Date().toISOString() };
      const reason = err instanceof Error ? err.message : 'Error inesperado al consultar Gemini.';
      const localRes = runLocalKnowledgeEngine(req);
      return {
        ...localRes,
        warning: `Gemini no respondió (${reason}). Se utilizó el Motor Local gratuito basado en el catálogo oficial.`,
      };
    }
  }

  const localRes = runLocalKnowledgeEngine(req);
  return {
    ...localRes,
    warning:
      'Usando Motor Local gratuito (base de conocimientos oficial): Gemini no está configurado en el servidor.',
  };
}
