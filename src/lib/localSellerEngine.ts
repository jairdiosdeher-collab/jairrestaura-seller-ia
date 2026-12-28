import type { SellerAIReply } from '../types';

export interface EngineCatalogItem {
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

export interface EngineFAQItem {
  question: string;
  answer: string;
  category: string;
}

export interface EngineHistoryItem {
  sender: 'cliente' | 'seller' | 'humano' | 'sistema';
  text: string;
}

export interface LocalEngineInput {
  userMessage: string;
  history: EngineHistoryItem[];
  business: {
    name: string;
    director: string;
    sector: string;
    currency: string;
    toneGuidelines: string;
    objectionGuidelines: string;
    welcomeMessage: string;
  };
  catalog: EngineCatalogItem[];
  faqs: EngineFAQItem[];
  contactName?: string;
  contactAuthorized?: boolean;
  ownerName?: string;
}

const STOPWORDS = new Set([
  'que', 'como', 'cual', 'cuales', 'donde', 'cuando', 'quien', 'quienes',
  'para', 'por', 'con', 'sin', 'una', 'uno', 'unos', 'unas', 'las', 'los',
  'del', 'esa', 'ese', 'eso', 'esta', 'este', 'esto', 'esas', 'esos',
  'estas', 'estos', 'ella', 'ellos', 'ellas', 'nos', 'mis', 'tus', 'sus',
  'muy', 'mas', 'menos', 'pero', 'porque', 'aunque', 'sobre', 'entre',
  'hacia', 'hasta', 'desde', 'todo', 'toda', 'todos', 'todas', 'algo',
  'nada', 'otro', 'otra', 'otros', 'otras', 'tienen', 'tiene', 'hay',
  'son', 'estan', 'ser', 'estar', 'hacer', 'puedo', 'puede', 'puedes',
  'podria', 'quiero', 'quisiera', 'queria', 'saber', 'dime', 'hola',
  'buenos', 'buenas', 'dias', 'tardes', 'noches', 'gracias', 'favor',
  'hoy', 'ahora', 'aqui', 'ahi', 'alli', 'bien', 'mal', 'mucho', 'poco',
  'tanto', 'tambien', 'solo', 'solamente', 'parece', 'creo', 'digo',
  'deberia', 'debo', 'aceptan', 'acepta', 'reciben', 'recibe', 'ofrecen',
  'ofrece', 'venden', 'vende', 'manejan', 'maneja', 'cuesta', 'cuestan',
  'vale', 'valen', 'cuanto', 'cuanta', 'precio', 'precios', 'costo',
  'costos', 'valor', 'valores', 'tarifa', 'tarifas', 'incluye', 'incluyen',
  'incluido', 'incluidos', 'incluida', 'incluidas', 'trae', 'traen',
  'consiste', 'trata', 'comenzar', 'empezar', 'iniciar', 'pagar', 'pago',
  'pagos', 'medio', 'medios', 'metodo', 'metodos', 'forma', 'formas',
  'caro', 'cara', 'costoso', 'costosa', 'elevado', 'elevada', 'economico',
  'economica', 'barato', 'barata', 'contratar', 'contratarla', 'contratarlo',
  'comprar', 'comprarla', 'comprarlo', 'adquirir', 'adquirirla', 'adquirirlo',
  'tomarla', 'tomarlo', 'agendar', 'agendarla', 'reservar', 'reservarla',
  'hablar', 'persona', 'humano', 'asesor', 'alguien', 'tengo', 'duda',
  'dudas', 'informacion', 'info', 'servicio', 'servicios', 'producto',
  'productos', 'catalogo', 'opciones', 'opcion', 'plan', 'planes',
  'modalidad', 'modalidades', 'varios', 'varias', 'diferente', 'diferentes',
  'diferencia', 'diferencias', 'compara', 'comparar', 'comparame',
  'comparacion', 'comparativa', 'describe', 'describeme', 'describir',
  'descripcion', 'explica', 'explicame', 'cuentame', 'hablame', 'recibo',
  'recibe', 'beneficio', 'beneficios', 'caracteristica', 'caracteristicas',
  'detalle', 'detalles', 'tres', 'dos', 'uno', 'usted', 'ustedes',
  'nosotros', 'mio', 'mia', 'tuyo', 'tuya', 'necesito', 'necesita',
  'recomiendas', 'recomienda', 'recomiendan', 'recomendar', 'recomendacion',
  'aconsejas', 'conviene', 'mejor', 'elegir', 'decidir', 'ayuda',
  'pequeno', 'pequena', 'recibo', 'alcanzo', 'tiempo', 'pierdo', 'perdiendo',
  'responder', 'contestar', 'atender', 'sistema', 'inteligencia', 'artificial',
  'whatsapp', 'instagram', 'messenger', 'correo', 'negocio', 'empresa',
  'cliente', 'clientes', 'consulta', 'consultas', 'mensaje', 'mensajes',
]);

/**
 * Generic commercial domain words that appear inside product titles/descriptions
 * but MUST NOT trigger a direct product match on their own (e.g. a customer
 * saying "pierdo ventas y no hago seguimiento" is describing a problem, NOT
 * asking for "Guía Práctica de Ventas y Seguimiento IA").
 */
const GENERIC_DOMAIN_TOKENS = new Set([
  'venta', 'ventas', 'seguimiento', 'seguimientos', 'atencion',
  'automatizar', 'automatizacion', 'comercial', 'comerciales',
  'digital', 'digitales', 'proceso', 'procesos', 'canal', 'canales',
  'catalogo', 'preguntas', 'frecuentes', 'reglas', 'ordenar',
  'emprendedor', 'emprendedores', 'individual', 'acompanamiento',
  'formacion', 'consultoria',
]);

const RESERVED_ROLE_NAMES = new Set([
  'visitante',
  'cliente de prueba',
  'cliente',
  'usuario',
  'propietario',
  'administrador',
  'admin',
  'asesor',
  'asesor humano',
  'agente',
  'agente humano',
  'director',
]);

function normalizeForMatching(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemSpanish(word: string): string {
  if (word.length <= 4) return word;
  if (word.endsWith('ciones')) return word.slice(0, -6) + 'cion';
  if (word.endsWith('siones')) return word.slice(0, -6) + 'sion';
  if (word.endsWith('es') && word.length > 5) return word.slice(0, -2);
  if (word.endsWith('s') && word.length > 4) return word.slice(0, -1);
  return word;
}

function extractKeywords(text: string): string[] {
  return normalizeForMatching(text)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
}

function formatMoneySimple(amount: number, currency: string): string {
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

function typeLabel(type: EngineCatalogItem['type']): string {
  return type === 'servicio' ? 'Servicio' : 'Producto';
}

function availabilityText(p: EngineCatalogItem): string {
  if (!p.available) return 'no está disponible por el momento';
  if (p.stock === null) return 'disponible';
  if (p.stock > 0) {
    return `disponible (${p.stock} ${p.stock === 1 ? 'cupo/unidad registrada' : 'cupos/unidades registrados'})`;
  }
  return 'agotado actualmente';
}

function extractContactData(text: string) {
  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+?\d[\d\s\-()]{6,16}\d)/);
  const nameMatch = text.match(
    /(?:me llamo|soy|mi nombre es)\s+([A-ZÁÉÍÓÚÑa-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑa-záéíóúñ]+)?)/i,
  );
  return {
    detectedEmail: emailMatch?.[0],
    detectedPhone: phoneMatch?.[0]?.trim(),
    detectedName: nameMatch?.[1]?.trim(),
  };
}

/**
 * Prevents calling a buyer by the business owner/director's name or generic role labels,
 * and respects authorization flag when provided.
 */
function pickSafeCustomerName(input: LocalEngineInput): string {
  if (input.contactAuthorized === false) return '';
  if (!input.contactName) return '';

  const raw = input.contactName.trim();
  const norm = normalizeForMatching(raw);
  if (!norm || RESERVED_ROLE_NAMES.has(norm)) return '';

  const blockedTokens = new Set<string>();
  const ownerSources = [input.business.director, input.ownerName || ''];
  for (const src of ownerSources) {
    const clean = normalizeForMatching(src);
    if (!clean) continue;
    for (const token of clean.split(/\s+/)) {
      if (token.length >= 3 && !['pastor', 'psicologo', 'director', 'del', 'los'].includes(token)) {
        blockedTokens.add(token);
      }
    }
  }

  const candidateFirst = norm.split(/\s+/)[0];
  if (
    blockedTokens.has(candidateFirst) ||
    norm === normalizeForMatching(input.business.director) ||
    (input.ownerName && norm === normalizeForMatching(input.ownerName))
  ) {
    return '';
  }

  return raw;
}

function scoreProduct(text: string, p: EngineCatalogItem): number {
  const q = normalizeForMatching(text);
  const keywords = extractKeywords(text);
  const nameNorm = normalizeForMatching(p.name);
  const catNorm = normalizeForMatching(p.category);
  const nameTokens = new Set(extractKeywords(p.name).map(stemSpanish));
  const catTokens = new Set(extractKeywords(p.category).map(stemSpanish));
  const descTokens = new Set(extractKeywords(p.description).map(stemSpanish));

  let score = 0;

  if (nameNorm.length >= 4 && q.includes(nameNorm)) {
    score += 14;
  }

  for (const kw of keywords) {
    const st = stemSpanish(kw);
    const isGeneric = GENERIC_DOMAIN_TOKENS.has(kw) || GENERIC_DOMAIN_TOKENS.has(st);

    if (nameTokens.has(st) || (kw.length >= 5 && !isGeneric && nameNorm.includes(kw))) {
      score += isGeneric ? 0.5 : 4;
    } else if (catTokens.has(st) || (kw.length >= 5 && !isGeneric && catNorm.includes(kw))) {
      score += isGeneric ? 0.4 : 2.5;
    } else if (descTokens.has(st)) {
      score += isGeneric ? 0.25 : 1.2;
    }
  }

  // Distinct product-identifying tokens only
  if (nameNorm.includes('diagnostico') && q.includes('diagnostico')) score += 4;
  if (nameNorm.includes('guia') && /\b(guia|manual)\b/.test(q)) score += 4;
  if (nameNorm.includes('implementacion') && /\bimplementacion\b/.test(q)) score += 4;
  if (nameNorm.includes('sesion') && /\bsesion\b/.test(q)) score += 2.5;

  return score;
}

function findDirectProductMatches(text: string, catalog: EngineCatalogItem[]): EngineCatalogItem[] {
  return catalog
    .map((product) => ({ product, score: scoreProduct(text, product) }))
    .filter((item) => item.score >= 3.5)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.product);
}

function findServiceByRole(
  catalog: EngineCatalogItem[],
  kind: 'diagnostic' | 'implementation' | 'guide',
): EngineCatalogItem | null {
  const rx =
    kind === 'diagnostic'
      ? /diagnostico|sesion/
      : kind === 'implementation'
        ? /implementacion/
        : /guia|manual/;
  return catalog.find((p) => rx.test(normalizeForMatching(p.name))) ?? null;
}

function findUniqueNameHint(q: string, catalog: EngineCatalogItem[]): EngineCatalogItem | null {
  const hints: Array<[RegExp, string]> = [
    [/\b(sesion|diagnostico|asesoria)\b/, 'diagnostico'],
    [/\b(guia|manual)\b/, 'guia'],
    [/\bimplementacion\b/, 'implementacion'],
  ];
  for (const [rx, token] of hints) {
    if (!rx.test(q)) continue;
    const hits = catalog.filter((p) => normalizeForMatching(p.name).includes(token));
    if (hits.length === 1) return hits[0];
  }
  return null;
}

function findExplicitlyNamedItems(q: string, catalog: EngineCatalogItem[]): EngineCatalogItem[] {
  const hits: EngineCatalogItem[] = [];
  for (const p of catalog) {
    const nameNorm = normalizeForMatching(p.name);
    if (nameNorm.length >= 4 && q.includes(nameNorm)) {
      hits.push(p);
      continue;
    }
    if (nameNorm.includes('diagnostico') && /\b(diagnostico|asesoria|sesion)\b/.test(q)) {
      hits.push(p);
    } else if (nameNorm.includes('implementacion') && /\bimplementacion( guiada)?\b/.test(q)) {
      hits.push(p);
    } else if (nameNorm.includes('guia') && /\b(guia|manual)\b/.test(q)) {
      hits.push(p);
    }
  }
  return hits;
}

function matchUnambiguousProduct(text: string, catalog: EngineCatalogItem[]): EngineCatalogItem | null {
  const msgNorm = normalizeForMatching(text);
  const exactHits = catalog.filter((p) => {
    const nameNorm = normalizeForMatching(p.name);
    return nameNorm.length >= 4 && msgNorm.includes(nameNorm);
  });
  if (exactHits.length === 1) return exactHits[0];
  if (exactHits.length > 1) return null;

  const scored = catalog
    .map((product) => ({ product, score: scoreProduct(text, product) }))
    .filter((x) => x.score >= 3.5)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 1) return scored[0].product;
  if (scored.length > 1 && scored[0].score >= scored[1].score + 2) {
    return scored[0].product;
  }
  return null;
}

function resolveContextProduct(
  history: EngineHistoryItem[],
  catalog: EngineCatalogItem[],
): EngineCatalogItem | null {
  const start = Math.max(0, history.length - 10);

  for (let i = history.length - 1; i >= start; i--) {
    if (history[i].sender !== 'cliente') continue;
    const hit = matchUnambiguousProduct(history[i].text, catalog);
    if (hit) return hit;
  }

  for (let i = history.length - 1; i >= start; i--) {
    if (history[i].sender === 'cliente') continue;
    const hit = matchUnambiguousProduct(history[i].text, catalog);
    if (hit) return hit;
  }

  return null;
}

function findMatchingFaq(
  text: string,
  faqs: EngineFAQItem[],
  extraTerms?: RegExp,
): EngineFAQItem | null {
  const keywords = extractKeywords(text);
  let best: { faq: EngineFAQItem; score: number } | null = null;

  for (const faq of faqs) {
    const qNorm = normalizeForMatching(faq.question);
    const aNorm = normalizeForMatching(faq.answer);
    const qTokens = new Set(extractKeywords(faq.question).map(stemSpanish));
    const aTokens = new Set(extractKeywords(faq.answer).map(stemSpanish));
    let score = 0;

    for (const kw of keywords) {
      const st = stemSpanish(kw);
      if (qTokens.has(st)) score += 3;
      else if (aTokens.has(st)) score += 1;
    }
    if (extraTerms && (extraTerms.test(qNorm) || extraTerms.test(aNorm))) {
      score += 4;
    }
    if (score >= 3 && (!best || score > best.score)) {
      best = { faq, score };
    }
  }

  return best?.faq ?? null;
}

function findPlansFaq(faqs: EngineFAQItem[], productName?: string): EngineFAQItem | null {
  const pNorm = productName ? normalizeForMatching(productName) : '';
  for (const faq of faqs) {
    const text = normalizeForMatching(`${faq.question} ${faq.answer}`);
    if (!/\b(plan|planes|modalidad|modalidades)\b/.test(text)) continue;
    if (!pNorm || text.includes(pNorm)) {
      return faq;
    }
  }
  return null;
}

function formatShortOptionLine(p: EngineCatalogItem): string {
  const promo = p.promotion ? ` · Promoción registrada: ${p.promotion}` : '';
  return `• ${p.name} (${typeLabel(p.type)} · ${p.category}): ${formatMoneySimple(p.price, p.currency)} — ${p.description} [${availabilityText(p)}${promo}]`;
}

function formatStructuredCatalogItem(
  p: EngineCatalogItem,
  dims: { desc: boolean; price: boolean; plans: boolean; deliverables: boolean },
  plansFaq: EngineFAQItem | null,
): string {
  const lines: string[] = [`${p.name} (${typeLabel(p.type)} · ${p.category})`];
  if (dims.desc || dims.deliverables) {
    lines.push(`• Descripción registrada: ${p.description}`);
  }
  if (dims.price) {
    const promo = p.promotion ? ` | Promoción registrada: ${p.promotion}` : '';
    lines.push(
      `• Precio oficial (${typeLabel(p.type).toLowerCase()} individual, no es precio de un plan): ${formatMoneySimple(p.price, p.currency)} · ${availabilityText(p)}${promo}`,
    );
  }
  if (dims.plans) {
    lines.push(
      plansFaq
        ? `• Planes/modalidades registrados: ${plansFaq.answer}`
        : `• Planes incluidos: No hay planes ni modalidades diferenciados registrados para este ${typeLabel(p.type).toLowerCase()}.`,
    );
  }
  return lines.join('\n');
}

function formatGroupedCatalog(
  catalog: EngineCatalogItem[],
  opts: { includePlansNote: boolean; showDetailedDimensions?: boolean },
  faqs: EngineFAQItem[],
): string {
  const products = catalog.filter((p) => p.type === 'producto');
  const services = catalog.filter((p) => p.type === 'servicio');
  const blocks: string[] = [];

  if (opts.showDetailedDimensions) {
    if (products.length > 0) {
      blocks.push(
        `PRODUCTOS REGISTRADOS:\n${products
          .map((p) =>
            formatStructuredCatalogItem(
              p,
              { desc: true, price: true, plans: true, deliverables: true },
              findPlansFaq(faqs, p.name),
            ),
          )
          .join('\n\n')}`,
      );
    }
    if (services.length > 0) {
      blocks.push(
        `SERVICIOS REGISTRADOS:\n${services
          .map((p) =>
            formatStructuredCatalogItem(
              p,
              { desc: true, price: true, plans: true, deliverables: true },
              findPlansFaq(faqs, p.name),
            ),
          )
          .join('\n\n')}`,
      );
    }
    return blocks.join('\n\n');
  }

  if (products.length > 0) {
    blocks.push(`Productos:\n${products.map(formatShortOptionLine).join('\n')}`);
  }
  if (services.length > 0) {
    blocks.push(`Servicios:\n${services.map(formatShortOptionLine).join('\n')}`);
  }
  if (opts.includePlansNote) {
    blocks.push(
      'Nota sobre planes y modalidades: Ninguna de estas opciones tiene planes ni modalidades diferenciados registrados en el catálogo; cada valor corresponde al producto o servicio individual.',
    );
  }
  return blocks.join('\n\n');
}

function formatCatalogComparison(items: EngineCatalogItem[], faqs: EngineFAQItem[]): string {
  const ordered = [...items].sort((a, b) => a.price - b.price);
  const itemsBlock = ordered
    .map((p, idx) => {
      const plansFaq = findPlansFaq(faqs, p.name);
      const promoLine = p.promotion ? p.promotion : 'Ninguna registrada';
      const plansLine = plansFaq
        ? plansFaq.answer
        : 'Sin planes ni modalidades diferenciados registrados';
      return [
        `${idx + 1}. ${p.name}`,
        `   • Tipo y categoría: ${typeLabel(p.type)} · ${p.category}`,
        `   • Precio oficial individual: ${formatMoneySimple(p.price, p.currency)}`,
        `   • Disponibilidad: ${availabilityText(p)}`,
        `   • Enfoque/descripción registrada: ${p.description}`,
        `   • Promoción registrada: ${promoLine}`,
        `   • Planes incluidos: ${plansLine}`,
      ].join('\n');
    })
    .join('\n\n');

  const isTwoServices = ordered.length === 2 && ordered.every((p) => p.type === 'servicio');
  const title = isTwoServices
    ? 'Diferencias entre los dos servicios consultados (según el catálogo oficial):'
    : `Comparación oficial de las ${ordered.length} opciones registradas (ordenadas de menor a mayor inversión):`;

  const diffNote =
    ordered.length >= 2
      ? `Resumen de diferencia: ${ordered[0].name} (${typeLabel(ordered[0].type).toLowerCase()}, ${formatMoneySimple(ordered[0].price, ordered[0].currency)}) es la alternativa de menor inversión y está orientada a su alcance registrado; ${ordered[ordered.length - 1].name} (${typeLabel(ordered[ordered.length - 1].type).toLowerCase()}, ${formatMoneySimple(ordered[ordered.length - 1].price, ordered[ordered.length - 1].currency)}) implica un alcance distinto según su descripción oficial.`
      : '';

  const transparencyNote = isTwoServices
    ? 'Importante: ninguno de los servicios garantiza conexión automática activa a WhatsApp Business Cloud API ni atención automática 24/7 en canales externos mientras no se configuren credenciales e infraestructura aparte.'
    : 'No existen planes ni submodalidades diferenciados registrados dentro de estas opciones, ni voy a inventar características o integraciones fuera de lo documentado.';

  return `${title}\n\n${itemsBlock}\n\n${diffNote}\n\n${transparencyNote}\n\nSi me cuentas si ya tienes claro tu catálogo y proceso o prefieres ordenar primero tu situación, puedo orientarte sin presión.`;
}

function buildConsultativeRecommendation(params: {
  q: string;
  bizName: string;
  addr: string;
  availableCatalog: EngineCatalogItem[];
  asksComparisonToo: boolean;
  asksPriceToo: boolean;
}): SellerAIReply {
  const { q, bizName, addr, availableCatalog, asksComparisonToo, asksPriceToo } = params;
  const diag = findServiceByRole(availableCatalog, 'diagnostic');
  const impl = findServiceByRole(availableCatalog, 'implementation');
  const guide = findServiceByRole(availableCatalog, 'guide');

  const mentionsWhatsApp = /whatsapp/.test(q);
  const mentionsFollowUp = /seguimiento|pierdo (ventas|clientes)|no alcanzo|no respondo/.test(q);
  const mentionsAutomation = /automatiz|implementar|inteligencia artificial|\bia\b|sistema/.test(q);
  const clearlyReadyForImpl =
    /(ya tengo claro|ya se que necesito|solo necesito configurar|quiero acompanamiento para configurar)/.test(q) &&
    !/(no se si|no se como|no se por donde|no estoy segur)/.test(q);

  const problemParts: string[] = [];
  if (mentionsWhatsApp) problemParts.push('recibir consultas por WhatsApp sin alcanzar a responderlas a tiempo');
  if (mentionsFollowUp && !mentionsWhatsApp) problemParts.push('perder oportunidades por falta de respuesta o seguimiento oportuno');
  if (mentionsFollowUp && mentionsWhatsApp) problemParts.push('perder ventas por falta de seguimiento');
  if (mentionsAutomation && problemParts.length === 0) problemParts.push('querer ordenar y automatizar la atención sin tener claro el primer paso');

  const problemSummary =
    problemParts.length > 0
      ? `Entiendo la situación que describes${addr}: ${problemParts.join(' y ')}.`
      : `Gracias por explicar tu necesidad${addr}. Antes de sugerir una compra, conviene elegir el servicio que realmente se ajuste a tu etapa actual.`;

  const lines: string[] = [problemSummary];

  if (diag || impl) {
    lines.push('\nEn el catálogo oficial de ' + bizName + ' hay dos servicios distintos según qué tan claro tengas tu proceso hoy:');
    if (diag) {
      lines.push(
        `• ${diag.name} (Servicio · ${formatMoneySimple(diag.price, diag.currency)} · ${availabilityText(diag)}): ${diag.description}`,
      );
    }
    if (impl) {
      lines.push(
        `• ${impl.name} (Servicio · ${formatMoneySimple(impl.price, impl.currency)} · ${availabilityText(impl)}): ${impl.description}`,
      );
    }
  }

  let matchedProductIds: string[] = [];
  let recommendationReason = '';

  if (clearlyReadyForImpl && impl) {
    lines.push(
      `\nRecomendación: dado que ya tienes claridad sobre configurar tu sistema con acompañamiento, la opción más coherente es ${impl.name} (${formatMoneySimple(impl.price, impl.currency)}).`,
    );
    matchedProductIds = [impl.id];
    recommendationReason = 'El cliente indicó tener claro que necesita acompañamiento de configuración.';
  } else if (diag) {
    const whyText = impl
      ? `Mi recomendación es comenzar por ${diag.name} (${formatMoneySimple(diag.price, diag.currency)}), y no pasar directo a ${impl.name} (${formatMoneySimple(impl.price, impl.currency)}). ¿Por qué? Porque cuando todavía hay dudas entre asesoría e implementación o no está definido cómo empezar, una sesión de 60 minutos permite ordenar tu proceso de atención, catálogo, seguimiento y necesidades de automatización antes de invertir en una implementación mayor.`
      : `Mi recomendación es comenzar por ${diag.name} (${formatMoneySimple(diag.price, diag.currency)}) porque permite ordenar tu proceso de atención, catálogo y seguimiento antes de tomar decisiones técnicas mayores.`;
    lines.push(`\n${whyText}`);
    if (impl) {
      lines.push(
        `Más adelante, si confirmas que quieres acompañamiento directo para cargar tu catálogo real, preguntas frecuentes, reglas y preparación de canales, puedes evaluar ${impl.name} (${formatMoneySimple(impl.price, impl.currency)}, ${availabilityText(impl)}).`,
      );
      matchedProductIds = [diag.id, impl.id];
    } else {
      matchedProductIds = [diag.id];
    }
    recommendationReason =
      'El cliente describe un problema operativo y duda entre asesoría e implementación; se recomienda empezar con Diagnóstico Comercial para ordenar el proceso antes de implementar.';
  } else if (impl) {
    lines.push(
      `\nActualmente el servicio registrado disponible para acompañarte es ${impl.name} (${formatMoneySimple(impl.price, impl.currency)}).`,
    );
    matchedProductIds = [impl.id];
    recommendationReason = 'Único servicio de acompañamiento disponible en el catálogo.';
  }

  if (guide) {
    lines.push(
      `\n(Nota: existe aparte un producto digital de autoestudio, ${guide.name}, pero no es un servicio de asesoría ni de implementación; por eso no lo selecciono como recomendación principal para este caso.)`,
    );
  }

  lines.push(
    '\nTransparencia importante: ninguno de estos servicios incluye ni garantiza una conexión automática funcional a WhatsApp Business Cloud API ni atención automática 24/7 en canales externos; esas integraciones requieren cuentas oficiales de Meta, credenciales y configuración externa independiente.',
  );

  lines.push(
    '\nPara orientarte aún mejor sin presionarte a contratar, cuéntame dos cosas:\n1. ¿Aproximadamente cuántas consultas recibes al día por WhatsApp?\n2. ¿Ya tienes definidos tus productos, precios y preguntas frecuentes en un documento o todavía están sin ordenar?',
  );

  const secondaryIntents: string[] = [];
  if (asksComparisonToo || (diag && impl && /(o implementar|o implementacion|o asesoria|o diagnostico)/.test(q))) {
    secondaryIntents.push('comparacion');
  }
  if (asksPriceToo) {
    secondaryIntents.push('consulta_precio');
  }

  return {
    reply: lines.join('\n'),
    engineUsed: 'local',
    intent: 'recomendacion',
    secondaryIntents: secondaryIntents.length > 0 ? secondaryIntents : undefined,
    contextUsed: false,
    recommendationReason,
    matchedProductIds,
    shouldCaptureLead: false,
    suggestedFollowUpReason: 'Solicitó recomendación entre asesoría e implementación',
    requiresHuman: false,
  };
}

function buildSingleProductMultiIntentReply(params: {
  product: EngineCatalogItem;
  bizName: string;
  addr: string;
  contextUsed: boolean;
  dims: {
    desc: boolean;
    price: boolean;
    plans: boolean;
    deliverables: boolean;
    buy: boolean;
  };
  namedMissingPlan: string | null;
  plansFaq: EngineFAQItem | null;
}): SellerAIReply {
  const { product: p, bizName, addr, contextUsed, dims, namedMissingPlan, plansFaq } = params;
  const kindLower = typeLabel(p.type).toLowerCase();
  const sections: string[] = [];
  const secondaryIntents: string[] = [];
  let requiresHuman = false;
  let intent: SellerAIReply['intent'] =
    p.type === 'servicio' ? 'consulta_servicio' : 'consulta_producto';

  if (namedMissingPlan) {
    sections.push(
      `Plan solicitado ("${namedMissingPlan}"): no existe ningún "${namedMissingPlan}" registrado en el catálogo oficial de ${bizName}${p ? ` para ${p.name}` : ''}, así que no voy a inventar su precio ni sus características. He dejado la consulta marcada para que un asesor humano te aclare o confirme si manejan una modalidad personalizada.`,
    );
    requiresHuman = true;
    intent = 'consulta_planes';
    secondaryIntents.push('producto_inexistente');
  }

  if (dims.desc || dims.deliverables) {
    sections.push(`Descripción registrada: ${p.description}`);
  }

  if (dims.price) {
    const promo = p.promotion ? ` · Promoción registrada: "${p.promotion}".` : '';
    sections.push(
      `Precio oficial: ${formatMoneySimple(p.price, p.currency)} — ${availabilityText(p)}. Este valor corresponde al ${kindLower} individual, no a un plan separado.${promo}`,
    );
  }

  if (dims.deliverables) {
    const linkInfo = p.purchaseUrl ? ` Enlace oficial registrado: ${p.purchaseUrl}.` : '';
    sections.push(
      `Qué incluye / qué recibes al contratar: únicamente lo descrito arriba.${linkInfo} No hay entregables adicionales, horarios exactos ni beneficios extra registrados en el catálogo, y prefiero no inventarlos.`,
    );
  }

  if (dims.plans && !namedMissingPlan) {
    if (plansFaq) {
      sections.push(`Planes y modalidades registrados: ${plansFaq.answer}`);
    } else {
      sections.push(
        `Planes incluidos: no hay planes ni modalidades diferenciados registrados para ${p.name}; se ofrece como un único ${kindLower} por ${formatMoneySimple(p.price, p.currency)} · ${availabilityText(p)} (precio del ${kindLower} individual, no de un plan).`,
      );
    }
  }

  if (dims.buy) {
    intent = 'contratacion';
    if (!p.available || (p.stock !== null && p.stock <= 0)) {
      sections.push(
        `Cómo comenzar: en este momento ${p.name} figura como ${availabilityText(p)}, por lo que no puedo gestionar una reserva ni confirmar disponibilidad. Puedo escalar tu consulta a atención humana.`,
      );
      requiresHuman = true;
    } else if (p.purchaseUrl) {
      sections.push(
        `Cómo comenzar: puedes revisar el proceso en el enlace oficial ${p.purchaseUrl}. No confirmo pagos ni ventas hasta que sean verificados externamente.`,
      );
    } else {
      sections.push(
        `Cómo comenzar: en este momento no hay un enlace de pago ni agenda automática configurado en el catálogo, así que no puedo confirmar reservas ni pagos desde aquí. He marcado la conversación para atención humana; si deseas que te contacten, comparte tu nombre, teléfono o correo y confírmame si autorizas su registro.`,
      );
      requiresHuman = true;
    }
  }

  const activeDimCount =
    Number(dims.desc) +
    Number(dims.price) +
    Number(dims.plans) +
    Number(dims.deliverables) +
    Number(dims.buy);

  if (!namedMissingPlan && !dims.buy) {
    if (activeDimCount === 1 && dims.price) {
      intent = 'consulta_precio';
    } else if (activeDimCount === 1 && dims.plans) {
      intent = 'consulta_planes';
    } else {
      intent = p.type === 'servicio' ? 'consulta_servicio' : 'consulta_producto';
      if (dims.price) secondaryIntents.push('consulta_precio');
      if (dims.plans) secondaryIntents.push('consulta_planes');
    }
  } else if (dims.buy) {
    if (dims.price) secondaryIntents.push('consulta_precio');
    if (dims.plans) secondaryIntents.push('consulta_planes');
  }

  let header = `Sobre ${p.name} (${typeLabel(p.type)} · ${p.category})${addr}:`;
  if (dims.plans && activeDimCount === 1 && !namedMissingPlan) {
    header = plansFaq
      ? `Sobre los planes registrados para ${p.name}${addr}:`
      : `No hay planes diferenciados registrados para ${p.name}${addr}. Esto es lo oficial en el catálogo:`;
    if (plansFaq && !dims.price) {
      sections.push(
        `Referencia oficial actual: ${formatMoneySimple(p.price, p.currency)} — ${availabilityText(p)} (precio del ${kindLower} individual, no de un plan).`,
      );
    }
  }

  const closing = requiresHuman
    ? ''
    : dims.plans || dims.deliverables || dims.desc
      ? '\n\nSi necesitas confirmar una modalidad personalizada, fechas o detalles fuera del catálogo, puedo pasarte con un asesor humano.'
      : '\n\n¿Te gustaría saber si se ajusta a tu caso o revisar cómo comenzar?';

  const reasonParts: string[] = [];
  if (dims.desc) reasonParts.push('descripción');
  if (dims.price) reasonParts.push('precio');
  if (dims.plans) reasonParts.push('planes');
  if (dims.deliverables) reasonParts.push('qué incluye');
  if (dims.buy) reasonParts.push('cómo comenzar');

  return {
    reply: `${header}\n\n${sections.map((s) => `• ${s}`).join('\n')}${closing}`,
    engineUsed: 'local',
    intent,
    secondaryIntents: secondaryIntents.length > 0 ? secondaryIntents : undefined,
    contextUsed,
    recommendationReason: null,
    matchedProductIds: [p.id],
    shouldCaptureLead: false,
    suggestedFollowUpReason: namedMissingPlan
      ? `Consultó un plan no registrado (${namedMissingPlan}) para ${p.name}`
      : `Consultó ${reasonParts.join(', ')} de ${p.name}`,
    requiresHuman,
  };
}

export function runConversationalLocalEngine(input: LocalEngineInput): SellerAIReply {
  const q = normalizeForMatching(input.userMessage);
  const extracted = extractContactData(input.userMessage);
  const name = pickSafeCustomerName(input);
  const addr = name ? `, ${name}` : '';
  const biz = input.business;
  const availableCatalog = input.catalog.filter((p) => p.available);

  const priorHistory =
    input.history.length > 0 &&
    input.history[input.history.length - 1].sender === 'cliente' &&
    normalizeForMatching(input.history[input.history.length - 1].text) === q
      ? input.history.slice(0, -1)
      : input.history;

  // Intent signals (computed fresh ONLY from current message!)
  const wantsHuman =
    /(hablar con (una |un )?(persona|humano|asesor|alguien|encargado|representante)|persona real|asesor humano|atencion humana|agente humano|necesito un humano|quiero un asesor|llamar|hablar con jair|hablar con el director|queja|reclamo|urgente|soporte humano)/.test(
      q,
    );

  const asksPaymentMethods =
    /(medios? de pago|metodos? de pago|formas? de pago|como (se |puedo )?paga|donde pago|aceptan (tarjeta|nequi|daviplata|pse|efectivo|transferencia|paypal|credito|debito)|transferencia bancaria|nequi|daviplata|pse|wompi|mercado pago|stripe|paypal|cuotas|financiacion|pago contra entrega)/.test(
      q,
    );

  const hasObjection =
    /(caro|cara|costoso|costosa|elevado|elevada|muy alto|mucho dinero|no tengo (plata|dinero|presupuesto)|presupuesto|vale la pena|por que deberia|justifica|no estoy segur|dudo|tengo dudas sobre|pensarlo|mas tarde|sin tiempo|no se si me sirve|garantia|descuento)/.test(
      q,
    );

  const asksRecommendation =
    /(que me recomiendas|que recomiendas|que me aconsejas|cual me conviene|cual me recomiendas|no se si necesito|no se cual (elegir|necesito|tomar)|no se como empezar|no se por donde empezar|por donde (empiezo|comienzo|deberia empezar)|que opcion me sirve|me conviene mas|necesito ayuda para decidir|pierdo (ventas|clientes)|no alcanzo a (responder|contestar)|no respondo .* a tiempo|asesoria o implementar|diagnostico o implementacion|quiero automatizar .* no se)/.test(
      q,
    );

  const asksCompare =
    /(compar(a|ar|ame|acion|ativa)|diferencias?\s+(entre|de)|en que se diferencian|cual es la diferencia|\bvs\b|\bversus\b|entre los (tres|dos)|los tres productos|los tres servicios|las tres opciones|todas las opciones)/.test(
      q,
    );

  const picksCheapest =
    /(el mas economic[oa]|la mas economic[oa]|mas economic[oa]|mas barat[oa]|menor (precio|costo|valor|inversion)|precio mas bajo|mas accesible|opcion mas economica)/.test(
      q,
    );

  const picksMostExpensive =
    /(el mas car[oa]|la mas car[oa]|mayor (precio|costo|valor|inversion)|mas complet[oa])/.test(q);

  const showsBuyIntent =
    /(quiero (contratar|comprar|adquirir|tomar|empezar|inscribirme|reservar|agendar|esta|este|el mas|la mas)|contratarl[ao]|comprarl[ao]|adquirirl[ao]|agendarl[ao]|reservarl[ao]|tomarl[ao]|lo llevo|la llevo|como (puedo )?(comenzar|empezar|iniciar|contratar|comprar|adquirir|inscribirme)|pasos para (contratar|comprar|empezar|comenzar)|estoy list[ao]|me animo)/.test(
      q,
    );

  const asksDescription =
    /(describeme|describe|describir|descripcion|de que trata|en que consiste|que es\b|cuentame sobre|hablame de|explicame)/.test(
      q,
    );

  const asksDeliverables =
    /(que incluye[n]?|que trae[n]?|que abarca[n]?|que contiene[n]?|que recibo|que recibe|al contratar|beneficios?|caracteristicas?|cuales son los detalles|dame detalles|mas detalles|mas informacion|duracion|que se hace en|como es la sesion|como es el servicio|como es el producto|como funciona (esa|ese|esta|este|la |el ))/.test(
      q,
    );

  const asksPlans =
    /(\bplanes?\b|\bplan\b|\bmodalidad(es)?\b|\bpaquetes?\b|\bversion(es)?\b|\bsuscripcion(es)?\b)/.test(
      q,
    );

  const namedPlanMatch = q.match(
    /\bplan\s+(basico|estandar|intermedio|pro|premium|vip|gold|plata|oro|platino|elite|empresarial|avanzado|inicial|gratis|gratuito|mensual|anual|personalizado|familiar|corporativo)\b/,
  );
  const namedMissingPlan = namedPlanMatch ? `Plan ${namedPlanMatch[1]}` : null;

  const asksPrice =
    /(cuanto cuesta[n]?|cuanto vale[n]?|cuanto sale[n]?|cual es el precio|cual es el costo|cual es el valor|que precio|que costo|que valor|\btarifas?\b|\binversion\b|\bprecios?\b|\bcostos?\b|\bcuesta[n]?\b|\bvale[n]?\b)/.test(
      q,
    );

  const asksServices =
    /(que servicios|cuales servicios|servicios (ofrecen|tienen|manejan|hay|disponibles)|que tipo de servicios|lista de servicios|\bservicios\b)/.test(
      q,
    );

  const asksProducts =
    /(que productos|cuales productos|productos (ofrecen|tienen|venden|hay|disponibles)|lista de productos|\bproductos\b)/.test(
      q,
    );

  const asksCatalog =
    /(que ofrecen|que tienen|que venden|que manejan|catalogo|opciones disponibles|que hay disponible|ver opciones)/.test(
      q,
    );

  const isGreeting =
    /^(hola|buenos dias|buenas tardes|buenas noches|buenas|saludos|que tal|hey|como estas)\b/.test(
      q,
    ) &&
    extractKeywords(input.userMessage).length <= 2 &&
    !asksServices &&
    !asksProducts &&
    !asksCatalog &&
    !asksPrice &&
    !asksDescription &&
    !asksDeliverables &&
    !asksPlans &&
    !asksCompare &&
    !asksRecommendation &&
    !asksPaymentMethods &&
    !showsBuyIntent &&
    !wantsHuman;

  const hasAnaphora =
    /(\besa\b|\bese\b|\beso\b|\besta\b|\beste\b|\bella\b|contratarl[ao]|comprarl[ao]|adquirirl[ao]|agendarl[ao]|reservarl[ao]|tomarl[ao]|el producto|la sesion|el servicio|la guia|el manual|incluye|costosa|costoso|cara|caro|comenzar|empezar)/.test(
      q,
    );

  // Explicit multi-item detection (e.g. comparing Diagnostico vs Implementacion)
  const explicitlyNamed = findExplicitlyNamedItems(q, input.catalog);

  // Single-item direct matches (only trusted when NOT asking open recommendation or multi-item comparison!)
  const directMatches =
    !asksRecommendation && !(asksCompare && explicitlyNamed.length >= 2)
      ? findDirectProductMatches(input.userMessage, input.catalog)
      : [];

  const superlativeProduct =
    !asksRecommendation && !asksCompare && directMatches.length === 0 && availableCatalog.length > 0
      ? picksCheapest
        ? [...availableCatalog].sort((a, b) => a.price - b.price)[0]
        : picksMostExpensive
          ? [...availableCatalog].sort((a, b) => b.price - a.price)[0]
          : null
      : null;

  const uniqueHint =
    !asksRecommendation && !asksCompare && !superlativeProduct && directMatches.length === 0
      ? findUniqueNameHint(q, input.catalog)
      : null;

  const hasSingleDetailIntent =
    asksDescription || asksDeliverables || asksPlans || asksPrice || showsBuyIntent || hasObjection;

  // Context is used ONLY when current message doesn't name an item AND genuinely continues prior topic
  const contextProduct =
    !asksRecommendation &&
    !asksCompare &&
    !asksServices &&
    !asksProducts &&
    !asksCatalog &&
    !superlativeProduct &&
    directMatches.length === 0 &&
    !uniqueHint &&
    !namedMissingPlan &&
    (hasAnaphora || hasSingleDetailIntent)
      ? resolveContextProduct(priorHistory, input.catalog)
      : null;

  const contextUsed = Boolean(contextProduct);
  const focusedProduct = superlativeProduct ?? directMatches[0] ?? uniqueHint ?? contextProduct ?? null;

  // 1. Human escalation requested explicitly
  if (wantsHuman) {
    return {
      reply: `Por supuesto${addr}. He marcado esta conversación para atención humana prioritaria con el equipo de ${biz.name} para que una persona real te acompañe directamente.\n\nNo voy a guardar ningún dato personal sin tu permiso. Si deseas que te contacten más rápido, puedes indicarme tu nombre, teléfono o correo y autorizar expresamente su registro para dar seguimiento.`,
      engineUsed: 'local',
      intent: 'solicitud_humana',
      contextUsed: false,
      matchedProductIds: focusedProduct ? [focusedProduct.id] : [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Cliente solicitó hablar con una persona',
      requiresHuman: true,
      ...extracted,
    };
  }

  // 2. Customer voluntarily shared contact data
  if (extracted.detectedEmail || extracted.detectedPhone) {
    const sharedWhat = [
      extracted.detectedPhone ? 'teléfono' : '',
      extracted.detectedEmail ? 'correo electrónico' : '',
    ]
      .filter(Boolean)
      .join(' y ');
    return {
      reply: `Gracias por compartir tu ${sharedWhat}${extracted.detectedName ? `, ${extracted.detectedName}` : addr}. Para cuidar tu privacidad, solo registraré esos datos en el CRM de ${biz.name} si confirmas que nos autorizas utilizarlos para atender tu consulta y dar seguimiento.\n\nMientras tanto, ¿deseas avanzar con algún producto o servicio en especial o prefieres que un asesor humano retome la conversación?`,
      engineUsed: 'local',
      intent: 'datos_contacto',
      contextUsed: false,
      matchedProductIds: focusedProduct ? [focusedProduct.id] : [],
      shouldCaptureLead: true,
      suggestedFollowUpReason: 'Cliente compartió datos de contacto (verificar autorización)',
      requiresHuman: false,
      ...extracted,
    };
  }

  // 3. Payment methods (NEVER invent payment rails!)
  if (asksPaymentMethods) {
    const payFaq = findMatchingFaq(
      input.userMessage,
      input.faqs,
      /(medio.*pago|metodo.*pago|forma.*pago|transferencia|tarjeta|nequi|daviplata|pse|efectivo|wompi|mercado pago|paypal|stripe|cuotas)/,
    );
    if (payFaq) {
      return {
        reply: `Sobre los medios de pago registrados en ${biz.name}: ${payFaq.answer}\n\nTen en cuenta que yo no confirmo pagos ni reservas sin una verificación externa real. ¿Te gustaría que coordinemos el paso siguiente o que un asesor humano te acompañe?`,
        engineUsed: 'local',
        intent: 'consulta_pago',
        contextUsed,
        matchedProductIds: focusedProduct ? [focusedProduct.id] : [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: 'Consultó medios de pago registrados',
        requiresHuman: false,
        ...extracted,
      };
    }
    return {
      reply: `Gracias por preguntar${addr}. Revisé nuestro catálogo y las preguntas frecuentes oficiales de ${biz.name}, pero en este momento no hay medios de pago registrados en la base de información.\n\nPrefiero ser transparente y no inventar bancos, billeteras ni pasarelas de pago. He marcado esta consulta para que un asesor humano te confirme los medios habilitados y el procedimiento real de verificación.`,
      engineUsed: 'local',
      intent: 'consulta_pago',
      contextUsed,
      matchedProductIds: focusedProduct ? [focusedProduct.id] : [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Preguntó medios de pago no registrados; confirmar con asesor',
      requiresHuman: true,
      ...extracted,
    };
  }

  // 4. Consultative recommendation / problem-oriented advisory (NEVER hijacked by Guía!)
  if (asksRecommendation) {
    const rec = buildConsultativeRecommendation({
      q,
      bizName: biz.name,
      addr,
      availableCatalog,
      asksComparisonToo: asksCompare,
      asksPriceToo: asksPrice,
    });
    return { ...rec, ...extracted };
  }

  // 5. Comparison (2 specific items like Diagnóstico vs Implementación, or full catalog)
  if (asksCompare) {
    const compareItems =
      explicitlyNamed.length >= 2 ? explicitlyNamed : availableCatalog;
    if (compareItems.length === 0) {
      return {
        reply: `En este momento no hay productos ni servicios activos en el catálogo de ${biz.name} para comparar. He marcado la consulta para que una persona del equipo pueda ayudarte.`,
        engineUsed: 'local',
        intent: 'comparacion',
        contextUsed: false,
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: 'Solicitó comparación con catálogo vacío',
        requiresHuman: true,
        ...extracted,
      };
    }
    return {
      reply: formatCatalogComparison(compareItems, input.faqs),
      engineUsed: 'local',
      intent: 'comparacion',
      contextUsed: false,
      matchedProductIds: compareItems.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Comparó opciones del catálogo',
      requiresHuman: false,
      ...extracted,
    };
  }

  // 6. Objection handling
  if (hasObjection) {
    if (focusedProduct) {
      const lowerAlt = availableCatalog
        .filter((p) => p.id !== focusedProduct.id && p.price < focusedProduct.price)
        .sort((a, b) => a.price - b.price)[0];

      const altSentence = lowerAlt
        ? `\n\nSi prefieres comenzar con una inversión menor, también tenemos registrada la opción ${lowerAlt.name} (${typeLabel(lowerAlt.type).toLowerCase()}, ${formatMoneySimple(lowerAlt.price, lowerAlt.currency)}), enfocada en: ${lowerAlt.description}`
        : '';

      const promoNote = focusedProduct.promotion
        ? ` Además, actualmente aparece con esta nota en el catálogo: ${focusedProduct.promotion}.`
        : '';

      return {
        reply: `Entiendo perfectamente que quieras evaluar la inversión antes de decidir${addr}. No hay ninguna presión.\n\nEn el caso de ${focusedProduct.name} (${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}), lo que está registrado en nuestro catálogo es: ${focusedProduct.description}${promoNote} Su propósito es darte claridad práctica con información real, sin improvisar.\n\nNo voy a prometerte resultados ni descuentos que no estén publicados en el catálogo.${altSentence}\n\n¿Te ayudaría resolver alguna duda puntual sobre si se ajusta a tu momento actual, o prefieres revisarlo con un asesor humano?`,
        engineUsed: 'local',
        intent: 'objecion',
        contextUsed,
        matchedProductIds: lowerAlt ? [focusedProduct.id, lowerAlt.id] : [focusedProduct.id],
        shouldCaptureLead: false,
        suggestedFollowUpReason: `Presentó objeción de precio/valor sobre ${focusedProduct.name}`,
        requiresHuman: false,
        ...extracted,
      };
    }

    const lowest = [...availableCatalog].sort((a, b) => a.price - b.price)[0];
    const altNote = lowest
      ? ` Por si deseas explorarlo, nuestra opción con menor inversión registrada es ${lowest.name} (${formatMoneySimple(lowest.price, lowest.currency)}).`
      : '';
    return {
      reply: `Entiendo tu punto${addr} y es totalmente válido evaluarlo con calma. ${biz.objectionGuidelines || 'Prefiero ofrecerte información clara y verificable para que decidas sin presión.'}${altNote}\n\nSi me dices cuál opción estás considerando, te cuento exactamente qué incluye según el catálogo o te conecto con una persona del equipo.`,
      engineUsed: 'local',
      intent: 'objecion',
      contextUsed: false,
      matchedProductIds: lowest ? [lowest.id] : [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Presentó objeción general; seguimiento consultivo',
      requiresHuman: false,
      ...extracted,
    };
  }

  // 7. Named nonexistent plan with NO matching product
  if (namedMissingPlan && !focusedProduct) {
    const generalPlansFaq = findPlansFaq(input.faqs);
    if (!generalPlansFaq) {
      const optionsBlock =
        availableCatalog.length > 0
          ? `\n\nLas opciones oficiales que sí tenemos registradas (productos y servicios individuales, sin planes diferenciados) son:\n${formatGroupedCatalog(availableCatalog, { includePlansNote: false }, input.faqs)}`
          : '';
      return {
        reply: `Revisé el catálogo oficial y las preguntas frecuentes de ${biz.name}, pero no existe ningún "${namedMissingPlan}" registrado ni planes diferenciados definidos, así que no voy a inventar precios ni beneficios.\n\nHe marcado esta consulta para atención humana, quien podrá confirmarte si existe alguna modalidad especial.${optionsBlock}`,
        engineUsed: 'local',
        intent: 'consulta_planes',
        secondaryIntents: ['producto_inexistente'],
        contextUsed: false,
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: `Consultó plan inexistente (${namedMissingPlan})`,
        requiresHuman: true,
        ...extracted,
      };
    }
  }

  // 8. Focused product or service — single OR combined multi-intent handling
  if (focusedProduct && !asksServices && !asksProducts && !asksCatalog) {
    const hasAnyRequestedDim =
      asksDescription ||
      asksPrice ||
      asksPlans ||
      asksDeliverables ||
      showsBuyIntent ||
      Boolean(namedMissingPlan);

    // Pure hiring/purchase intent
    if (
      showsBuyIntent &&
      !asksDescription &&
      !asksPrice &&
      !asksPlans &&
      !asksDeliverables &&
      !namedMissingPlan
    ) {
      const cheapestNote =
        superlativeProduct && picksCheapest
          ? 'Es nuestra opción de menor inversión registrada en el catálogo. '
          : '';
      if (!focusedProduct.available || (focusedProduct.stock !== null && focusedProduct.stock <= 0)) {
        return {
          reply: `Qué bueno saber de tu interés en ${focusedProduct.name}${addr}. Sin embargo, en este momento figura como ${availabilityText(focusedProduct)} en el catálogo, por lo que no puedo gestionar una reserva ni confirmar disponibilidad.\n\nSi deseas, puedo escalar tu consulta a atención humana para confirmar si habrá próximos cupos.`,
          engineUsed: 'local',
          intent: 'contratacion',
          contextUsed,
          matchedProductIds: [focusedProduct.id],
          shouldCaptureLead: false,
          suggestedFollowUpReason: `Interés en ${focusedProduct.name} actualmente no disponible`,
          requiresHuman: true,
          ...extracted,
        };
      }
      if (focusedProduct.purchaseUrl) {
        return {
          reply: `Me alegra que quieras avanzar con ${focusedProduct.name} (${typeLabel(focusedProduct.type)}, ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}, ${availabilityText(focusedProduct)})${addr}. ${cheapestNote}\n\nEstos son los pasos para comenzar:\n1. Revisa los detalles en el enlace oficial registrado: ${focusedProduct.purchaseUrl}\n2. Realiza el proceso únicamente por ese canal oficial; yo no confirmo pagos ni ventas hasta que sean verificados externamente.\n3. Si deseas acompañamiento antes de avanzar, dime si me autorizas registrar tus datos de contacto o te conecto con un asesor humano.`,
          engineUsed: 'local',
          intent: 'contratacion',
          contextUsed,
          matchedProductIds: [focusedProduct.id],
          shouldCaptureLead: false,
          suggestedFollowUpReason: `Quiere contratar ${focusedProduct.name}`,
          requiresHuman: false,
          ...extracted,
        };
      }
      const promoClause = focusedProduct.promotion ? ` (${focusedProduct.promotion})` : '';
      return {
        reply: `Excelente decisión${addr}. ${cheapestNote}${focusedProduct.name} (${typeLabel(focusedProduct.type)}) tiene un valor oficial de ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}${promoClause} y figura como ${availabilityText(focusedProduct)}.\n\nPara ser transparente contigo, en este momento no hay un enlace de pago ni agenda automática configurado en el catálogo, así que no puedo confirmar reservas, cobros ni pagos desde aquí. Tampoco incluye conexión automática garantizada a WhatsApp Cloud API mientras no se configure externamente.\n\nEl siguiente paso es coordinarlo directamente con el equipo humano de ${biz.name}. He dejado esta conversación preparada para atención humana; si además quieres que te contacten, por favor indícame tu nombre, teléfono o correo y confírmame si autorizas su registro.`,
        engineUsed: 'local',
        intent: 'contratacion',
        contextUsed,
        matchedProductIds: [focusedProduct.id],
        shouldCaptureLead: false,
        suggestedFollowUpReason: `Quiere contratar ${focusedProduct.name}; coordinar cierre humano`,
        requiresHuman: true,
        ...extracted,
      };
    }

    if (hasAnyRequestedDim) {
      const built = buildSingleProductMultiIntentReply({
        product: focusedProduct,
        bizName: biz.name,
        addr,
        contextUsed,
        dims: {
          desc: asksDescription,
          price: asksPrice,
          plans: asksPlans,
          deliverables: asksDeliverables,
          buy: showsBuyIntent,
        },
        namedMissingPlan,
        plansFaq: findPlansFaq(input.faqs, focusedProduct.name),
      });
      return { ...built, ...extracted };
    }

    // General single-product or single-service mention
    const promoClause = focusedProduct.promotion
      ? `\n• Promoción vigente registrada: ${focusedProduct.promotion}.`
      : '';
    const linkClause = focusedProduct.purchaseUrl
      ? `\n• Enlace oficial: ${focusedProduct.purchaseUrl}`
      : '';
    return {
      reply: `Sobre ${focusedProduct.name} (${typeLabel(focusedProduct.type)} · ${focusedProduct.category}):\n\n• Descripción registrada: ${focusedProduct.description}\n• Valor oficial individual: ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}\n• Disponibilidad: ${availabilityText(focusedProduct)}\n• Planes incluidos: sin planes ni modalidades diferenciados registrados.${promoClause}${linkClause}\n\n¿Te gustaría evaluar si se ajusta a tu caso, revisar otra alternativa o coordinar el siguiente paso?`,
      engineUsed: 'local',
      intent: focusedProduct.type === 'servicio' ? 'consulta_servicio' : 'consulta_producto',
      contextUsed,
      matchedProductIds: [focusedProduct.id],
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 9. Multi-intent query WITHOUT a specific product named
  const multiIntentCount =
    Number(asksDescription) + Number(asksPrice) + Number(asksPlans) + Number(asksDeliverables);
  if (
    !focusedProduct &&
    (multiIntentCount >= 2 || asksPlans) &&
    !asksServices &&
    !asksProducts &&
    !asksCatalog
  ) {
    if (availableCatalog.length === 0) {
      return {
        reply: `En este momento el catálogo de ${biz.name} no tiene productos ni servicios publicados, así que no puedo darte precios, descripciones ni planes. He marcado la consulta para atención humana.`,
        engineUsed: 'local',
        intent: asksPlans ? 'consulta_planes' : 'consulta_detalle',
        contextUsed: false,
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: 'Consulta de detalle/planes con catálogo vacío',
        requiresHuman: true,
        ...extracted,
      };
    }

    const askedSummary: string[] = [];
    if (asksDescription) askedSummary.push('descripción');
    if (asksDeliverables) askedSummary.push('qué incluye');
    if (asksPrice) askedSummary.push('precio');
    if (asksPlans) askedSummary.push('planes incluidos');

    const summaryList =
      askedSummary.length > 1
        ? `${askedSummary.slice(0, -1).join(', ')} y ${askedSummary[askedSummary.length - 1]}`
        : askedSummary[0];

    const intro =
      multiIntentCount >= 2
        ? `Con mucho gusto${addr}. Como no especificaste cuál opción buscas, te comparto de forma organizada estos datos (${summaryList}) de todo nuestro catálogo oficial, distinguiendo productos y servicios:`
        : `Sobre planes y modalidades en ${biz.name}${addr}: actualmente no hay planes ni submodalidades diferenciados registrados en el catálogo. Cada opción se ofrece de forma individual así:`;

    const secIntents: string[] = [];
    if (multiIntentCount >= 2) {
      if (asksPrice) secIntents.push('consulta_precio');
      if (asksPlans && !secIntents.includes('consulta_planes')) secIntents.push('consulta_planes');
    }

    return {
      reply: `${intro}\n\n${formatGroupedCatalog(availableCatalog, { includePlansNote: false, showDetailedDimensions: true }, input.faqs)}\n\nImportante: no existen planes diferenciados (como básico, pro o premium) ni entregables adicionales fuera de lo descrito arriba. Indícame cuál de estas opciones te interesa y me concentro únicamente en ella, o dime si deseas hablar con un asesor humano.`,
      engineUsed: 'local',
      intent: asksPlans && multiIntentCount === 1 ? 'consulta_planes' : 'consulta_detalle',
      secondaryIntents: secIntents.length > 0 ? secIntents : undefined,
      contextUsed: false,
      matchedProductIds: availableCatalog.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: `Consultó ${askedSummary.join(', ')} del catálogo`,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 10. Hiring intent with no product specified
  if (showsBuyIntent && availableCatalog.length > 0) {
    const options = availableCatalog
      .slice(0, 4)
      .map((p) => `• ${p.name} (${typeLabel(p.type)} — ${formatMoneySimple(p.price, p.currency)})`)
      .join('\n');
    return {
      reply: `Con mucho gusto te ayudo a comenzar${addr}. Para orientarte correctamente sin confirmar pagos ni reservas antes de tiempo, ¿cuál de nuestras opciones registradas te interesa?\n\n${options}\n\nCuando me indiques cuál es (o si prefieres la más económica), te compartiré el estado real de disponibilidad y el paso siguiente.`,
      engineUsed: 'local',
      intent: 'contratacion',
      contextUsed: false,
      matchedProductIds: availableCatalog.slice(0, 4).map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Expresó intención de contratar sin indicar opción específica',
      requiresHuman: false,
      ...extracted,
    };
  }

  // 11. Explicit FAQ match
  if (!asksServices && !asksProducts && !asksCatalog) {
    const faqMatch = findMatchingFaq(input.userMessage, input.faqs);
    if (faqMatch) {
      return {
        reply: `${faqMatch.answer}\n\n¿Deseas revisar alguno de nuestros productos o servicios o prefieres conversar con un asesor humano?`,
        engineUsed: 'local',
        intent: 'pregunta_frecuente',
        contextUsed: false,
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: null,
        requiresHuman: false,
        ...extracted,
      };
    }
  }

  // 12. Listing services specifically
  if (asksServices && !asksProducts) {
    const services = availableCatalog.filter((p) => p.type === 'servicio');
    const productsCount = availableCatalog.filter((p) => p.type === 'producto').length;
    if (services.length === 0) {
      return {
        reply: `En este momento no tenemos servicios activos registrados en el catálogo de ${biz.name}, así que no voy a inventar opciones ni precios. He dejado marcada tu consulta por si deseas confirmarlo con una persona del equipo.`,
        engineUsed: 'local',
        intent: 'consulta_servicio',
        contextUsed: false,
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: 'Consultó servicios sin opciones activas',
        requiresHuman: true,
        ...extracted,
      };
    }
    const extraProductNote =
      productsCount > 0
        ? `\n\nAdemás, contamos con ${productsCount} ${productsCount === 1 ? 'producto digital registrado por si también quieres conocerlo' : 'productos registrados por si también quieres conocerlos'}.`
        : '';
    return {
      reply: `Actualmente en ${biz.name} ofrecemos estos servicios oficiales (cada valor corresponde al servicio individual, sin planes diferenciados registrados):\n\n${services.map(formatShortOptionLine).join('\n\n')}${extraProductNote}\n\n¿Cuál se parece más a lo que necesitas hoy? Puedo explicarte en detalle qué incluye o ayudarte a decidir sin compromiso.`,
      engineUsed: 'local',
      intent: asksPrice ? 'consulta_precio' : 'consulta_servicio',
      contextUsed: false,
      matchedProductIds: services.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 13. Products / full catalog / general price list
  if (asksProducts || asksCatalog || asksPrice) {
    if (availableCatalog.length === 0) {
      return {
        reply: `En este momento el catálogo de ${biz.name} no tiene productos ni servicios publicados, así que no inventaré precios ni existencias. ¿Deseas que pase tu mensaje a atención humana para darte información oficial?`,
        engineUsed: 'local',
        intent: 'consulta_producto',
        contextUsed: false,
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: 'Consultó catálogo vacío; atención humana',
        requiresHuman: true,
        ...extracted,
      };
    }

    const header = asksProducts
      ? `Con gusto${addr}. En nuestro catálogo oficial distinguimos entre productos digitales y servicios; actualmente estas son todas las opciones disponibles y sus precios:`
      : `Con gusto${addr}. Esto es lo que tenemos disponible hoy en ${biz.name}, organizado por tipo:`;

    const grouped = formatGroupedCatalog(
      availableCatalog,
      { includePlansNote: asksPlans || asksPrice || asksProducts, showDetailedDimensions: false },
      input.faqs,
    );

    return {
      reply: `${header}\n\n${grouped}\n\n¿Cuál llama más tu atención? Puedo detallarte una opción específica, compararlas o ayudarte a comenzar sin compromiso.`,
      engineUsed: 'local',
      intent: asksPrice && !asksProducts && !asksCatalog ? 'consulta_precio' : 'consulta_producto',
      secondaryIntents: asksProducts && asksPrice ? ['consulta_precio'] : undefined,
      contextUsed: false,
      matchedProductIds: availableCatalog.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: asksPrice ? 'Solicitó información de precios y catálogo' : null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 14. Greeting
  if (isGreeting) {
    return {
      reply: `${biz.welcomeMessage || `¡Hola${addr}! Soy SELLER JAIR, asistente comercial de ${biz.name}.`}\n\nPuedo contarte qué productos y servicios están disponibles, precios reales del catálogo, comparar opciones o recomendarte por dónde empezar según tu situación. ¿Qué necesitas hoy?`,
      engineUsed: 'local',
      intent: 'saludo',
      contextUsed: false,
      matchedProductIds: [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 15. Missing info / Nonexistent product detection
  const keywords = extractKeywords(input.userMessage);
  const looksLikeCatalogAsk =
    keywords.length > 0 &&
    /(tienen|venden|ofrecen|manejan|hay|busco|hacen|disponible|curso|taller|libro|plan|paquete|terapia|software|app|camisa|zapato|celular|laptop|servicio|producto|precio|cuesta|vale|incluye|\?)/.test(
      q,
    );

  if (looksLikeCatalogAsk || keywords.length >= 2) {
    const altText =
      availableCatalog.length > 0
        ? `\n\nLo que sí tenemos registrado oficialmente en ${biz.name} hoy es:\n${availableCatalog
            .slice(0, 3)
            .map((p) => `• ${p.name} (${typeLabel(p.type)} — ${formatMoneySimple(p.price, p.currency)})`)
            .join('\n')}`
        : '';
    return {
      reply: `Gracias por preguntar${addr}. Revisé el catálogo y las preguntas frecuentes oficiales de ${biz.name} y no tengo información registrada sobre eso, por lo que no voy a inventar disponibilidad, planes, características ni precios.\n\nHe marcado esta conversación para revisión de un asesor humano, quien podrá confirmarte si existe fuera del catálogo o darte una orientación exacta.${altText}\n\n¿Te gustaría explorar alguna de estas opciones mientras tanto?`,
      engineUsed: 'local',
      intent: 'producto_inexistente',
      contextUsed: false,
      matchedProductIds: [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Consultó información o producto no registrado en el catálogo',
      requiresHuman: true,
      ...extracted,
    };
  }

  // 16. General calm fallback
  return {
    reply: `Gracias por escribirnos${addr}. Para ayudarte con información precisa —sin inventar nada que no esté en nuestro catálogo— puedes contarme qué problema buscas resolver, preguntarme por los productos o servicios disponibles, sus precios, comparar opciones o solicitar atención con una persona del equipo.`,
    engineUsed: 'local',
    intent: 'consulta_general',
    contextUsed: false,
    matchedProductIds: [],
    shouldCaptureLead: false,
    suggestedFollowUpReason: null,
    requiresHuman: false,
    ...extracted,
  };
}
