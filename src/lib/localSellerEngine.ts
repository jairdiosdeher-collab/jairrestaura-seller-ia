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
  'nosotros', 'mio', 'mia', 'tuyo', 'tuya',
]);

function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w\s@.+()-]/g, ' ')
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
  return normalizeText(text)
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
  if (p.stock > 0) return `disponible (${p.stock} ${p.stock === 1 ? 'cupo/unidad registrada' : 'cupos/unidades registrados'})`;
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

function scoreProduct(text: string, p: EngineCatalogItem): number {
  const q = normalizeText(text);
  const keywords = extractKeywords(text);
  const nameNorm = normalizeText(p.name);
  const catNorm = normalizeText(p.category);
  const descNorm = normalizeText(p.description);
  const nameTokens = new Set(extractKeywords(p.name).map(stemSpanish));
  const catTokens = new Set(extractKeywords(p.category).map(stemSpanish));
  const descTokens = new Set(extractKeywords(p.description).map(stemSpanish));

  let score = 0;

  if (nameNorm.length >= 4 && q.includes(nameNorm)) {
    score += 12;
  }

  for (const kw of keywords) {
    const st = stemSpanish(kw);
    if (nameTokens.has(st) || (kw.length >= 5 && nameNorm.includes(kw))) {
      score += 4;
    } else if (catTokens.has(st) || (kw.length >= 5 && catNorm.includes(kw))) {
      score += 2.5;
    } else if (descTokens.has(st)) {
      score += 1.2;
    }
  }

  if (nameNorm.includes('diagnostico') && q.includes('diagnostico')) score += 2;
  if (nameNorm.includes('guia') && (q.includes('guia') || q.includes('manual'))) score += 2;
  if (nameNorm.includes('implementacion') && q.includes('implementacion')) score += 2;

  return score;
}

function findDirectProductMatches(text: string, catalog: EngineCatalogItem[]): EngineCatalogItem[] {
  return catalog
    .map((product) => ({ product, score: scoreProduct(text, product) }))
    .filter((item) => item.score >= 3.5)
    .sort((a, b) => b.score - a.score)
    .map((item) => item.product);
}

function findUniqueNameHint(q: string, catalog: EngineCatalogItem[]): EngineCatalogItem | null {
  const hints: Array<[RegExp, string]> = [
    [/\bsesion\b/, 'sesion'],
    [/\bdiagnostico\b/, 'diagnostico'],
    [/\b(guia|manual)\b/, 'guia'],
    [/\bimplementacion\b/, 'implementacion'],
  ];
  for (const [rx, token] of hints) {
    if (!rx.test(q)) continue;
    const hits = catalog.filter((p) => normalizeText(p.name).includes(token));
    if (hits.length === 1) return hits[0];
  }
  return null;
}

function matchUnambiguousProduct(text: string, catalog: EngineCatalogItem[]): EngineCatalogItem | null {
  const msgNorm = normalizeText(text);
  const exactHits = catalog.filter((p) => {
    const nameNorm = normalizeText(p.name);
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
    const qNorm = normalizeText(faq.question);
    const aNorm = normalizeText(faq.answer);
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
  const pNorm = productName ? normalizeText(productName) : '';
  for (const faq of faqs) {
    const text = normalizeText(`${faq.question} ${faq.answer}`);
    if (!/\b(plan|planes|modalidad|modalidades)\b/.test(text)) continue;
    if (!pNorm || text.includes(pNorm)) {
      return faq;
    }
  }
  return null;
}

function pickGreetingName(contactName?: string): string {
  if (!contactName) return '';
  const lower = contactName.trim().toLowerCase();
  if (lower === 'visitante' || lower === 'cliente de prueba' || lower === 'cliente') return '';
  return contactName.trim();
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

function formatCatalogComparison(catalog: EngineCatalogItem[], faqs: EngineFAQItem[]): string {
  const ordered = [...catalog].sort((a, b) => a.price - b.price);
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

  const summaryLines: string[] = [];
  if (ordered.length >= 2) {
    const cheapest = ordered[0];
    const highest = ordered[ordered.length - 1];
    summaryLines.push(
      `Diferencias principales según los datos registrados: la opción de menor inversión es ${cheapest.name} (${typeLabel(cheapest.type).toLowerCase()}, ${formatMoneySimple(cheapest.price, cheapest.currency)}) y la de mayor inversión es ${highest.name} (${typeLabel(highest.type).toLowerCase()}, ${formatMoneySimple(highest.price, highest.currency)}).`,
    );
  }
  summaryLines.push(
    'No existen planes ni submodalidades diferenciados registrados dentro de estas opciones, ni voy a inventar características o beneficios fuera de lo documentado.',
  );

  return `Comparación oficial de las ${ordered.length} opciones registradas (ordenadas de menor a mayor inversión):\n\n${itemsBlock}\n\n${summaryLines.join(' ')}\n\n¿Cuál se adapta mejor a lo que buscas? Si quieres, puedo profundizar en una opción puntual o ayudarte con el siguiente paso.`;
}

function buildSingleProductMultiIntentReply(params: {
  product: EngineCatalogItem;
  bizName: string;
  addr: string;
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
  const { product: p, bizName, addr, dims, namedMissingPlan, plansFaq } = params;
  const kindLower = typeLabel(p.type).toLowerCase();
  const sections: string[] = [];
  let requiresHuman = false;
  let intent: SellerAIReply['intent'] = 'consulta_detalle';

  if (namedMissingPlan) {
    sections.push(
      `Plan solicitado ("${namedMissingPlan}"): no existe ningún "${namedMissingPlan}" registrado en el catálogo oficial de ${bizName} para ${p.name}, así que no voy a inventar su precio ni sus características. He dejado la consulta marcada para que un asesor humano te aclare o confirme si manejan una modalidad personalizada.`,
    );
    requiresHuman = true;
    intent = 'producto_inexistente';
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
    intent = 'interes_compra';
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

  if (activeDimCount === 1 && dims.price && !namedMissingPlan) {
    intent = 'consulta_precio';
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
    matchedProductIds: [p.id],
    shouldCaptureLead: false,
    suggestedFollowUpReason: namedMissingPlan
      ? `Consultó un plan no registrado (${namedMissingPlan}) para ${p.name}`
      : `Consultó ${reasonParts.join(', ')} de ${p.name}`,
    requiresHuman,
  };
}

export function runConversationalLocalEngine(input: LocalEngineInput): SellerAIReply {
  const q = normalizeText(input.userMessage);
  const extracted = extractContactData(input.userMessage);
  const name = pickGreetingName(input.contactName);
  const addr = name ? `, ${name}` : '';
  const biz = input.business;
  const availableCatalog = input.catalog.filter((p) => p.available);

  const priorHistory =
    input.history.length > 0 &&
    input.history[input.history.length - 1].sender === 'cliente' &&
    normalizeText(input.history[input.history.length - 1].text) === q
      ? input.history.slice(0, -1)
      : input.history;

  // Intent signals (combinable — no longer mutually exclusive!)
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

  const asksCompare =
    /(compar(a|ar|ame|acion|ativa)|diferencias?\s+(entre|de)|en que se diferencian|cual es la diferencia|\bvs\b|\bversus\b|entre los (tres|dos)|los tres productos|los tres servicios|las tres opciones|todas las opciones)/.test(
      q,
    );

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
    !asksPaymentMethods &&
    !showsBuyIntent &&
    !wantsHuman;

  const hasAnaphora =
    /(\besa\b|\bese\b|\beso\b|\besta\b|\beste\b|\bella\b|contratarl[ao]|comprarl[ao]|adquirirl[ao]|agendarl[ao]|reservarl[ao]|tomarl[ao]|el producto|la sesion|el servicio|la guia|el manual|incluye|costosa|costoso|cara|caro|comenzar|empezar)/.test(
      q,
    );

  const hasMultiDetailIntent =
    asksDescription || asksDeliverables || asksPlans || asksPrice || showsBuyIntent;

  // Resolve products (priority: superlative pick -> direct match -> unique name hint -> conversation context)
  const directMatches = findDirectProductMatches(input.userMessage, input.catalog);
  const superlativeProduct =
    directMatches.length === 0 && availableCatalog.length > 0
      ? picksCheapest
        ? [...availableCatalog].sort((a, b) => a.price - b.price)[0]
        : picksMostExpensive
          ? [...availableCatalog].sort((a, b) => b.price - a.price)[0]
          : null
      : null;

  const uniqueHint =
    !superlativeProduct && directMatches.length === 0
      ? findUniqueNameHint(q, input.catalog)
      : null;

  const contextProduct =
    !superlativeProduct &&
    directMatches.length === 0 &&
    !asksCompare &&
    !asksServices &&
    !asksProducts &&
    !asksCatalog &&
    (hasAnaphora || hasMultiDetailIntent || hasObjection)
      ? resolveContextProduct(priorHistory, input.catalog)
      : null;

  const focusedProduct = superlativeProduct ?? directMatches[0] ?? uniqueHint ?? contextProduct ?? null;

  // 1. Human escalation requested explicitly
  if (wantsHuman) {
    return {
      reply: `Por supuesto${addr}. He marcado esta conversación para atención humana prioritaria con el equipo de ${biz.name} para que una persona real te acompañe directamente.\n\nNo voy a guardar ningún dato personal sin tu permiso. Si deseas que te contacten más rápido, puedes indicarme tu nombre, teléfono o correo y autorizar expresamente su registro para dar seguimiento.`,
      engineUsed: 'local',
      intent: 'solicitud_humano',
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
      matchedProductIds: focusedProduct ? [focusedProduct.id] : [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Preguntó medios de pago no registrados; confirmar con asesor',
      requiresHuman: true,
      ...extracted,
    };
  }

  // 4. Objection handling (empathetic, consultative, value-based, real alternative without pressure)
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
      matchedProductIds: lowest ? [lowest.id] : [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Presentó objeción general; seguimiento consultivo',
      requiresHuman: false,
      ...extracted,
    };
  }

  // 5. Explicit comparison across catalog options
  if (asksCompare && !focusedProduct) {
    if (availableCatalog.length === 0) {
      return {
        reply: `En este momento no hay productos ni servicios activos en el catálogo de ${biz.name} para comparar. He marcado la consulta para que una persona del equipo pueda ayudarte.`,
        engineUsed: 'local',
        intent: 'consulta_producto',
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: 'Solicitó comparación con catálogo vacío',
        requiresHuman: true,
        ...extracted,
      };
    }
    return {
      reply: formatCatalogComparison(availableCatalog, input.faqs),
      engineUsed: 'local',
      intent: 'consulta_producto',
      matchedProductIds: availableCatalog.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Comparó las opciones del catálogo',
      requiresHuman: false,
      ...extracted,
    };
  }

  // 6. Named nonexistent plan with NO matching product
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
        intent: 'producto_inexistente',
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: `Consultó plan inexistente (${namedMissingPlan})`,
        requiresHuman: true,
        ...extracted,
      };
    }
  }

  // 7. Focused product — single OR combined multi-intent handling!
  if (focusedProduct && !asksServices && !asksProducts && !asksCatalog && !asksCompare) {
    const hasAnyRequestedDim =
      asksDescription || asksPrice || asksPlans || asksDeliverables || showsBuyIntent || Boolean(namedMissingPlan);

    // Pure purchase intent with no extra questions keeps a warm, direct closing response
    if (
      showsBuyIntent &&
      !asksDescription &&
      !asksPrice &&
      !asksPlans &&
      !asksDeliverables &&
      !namedMissingPlan
    ) {
      const cheapestNote = superlativeProduct && picksCheapest
        ? `Es nuestra opción de menor inversión registrada en el catálogo.`
        : '';
      if (!focusedProduct.available || (focusedProduct.stock !== null && focusedProduct.stock <= 0)) {
        return {
          reply: `Qué bueno saber de tu interés en ${focusedProduct.name}${addr}. Sin embargo, en este momento figura como ${availabilityText(focusedProduct)} en el catálogo, por lo que no puedo gestionar una reserva ni confirmar disponibilidad.\n\nSi deseas, puedo escalar tu consulta a atención humana para confirmar si habrá próximos cupos.`,
          engineUsed: 'local',
          intent: 'interes_compra',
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
          intent: 'interes_compra',
          matchedProductIds: [focusedProduct.id],
          shouldCaptureLead: false,
          suggestedFollowUpReason: `Listo para comenzar con ${focusedProduct.name}`,
          requiresHuman: false,
          ...extracted,
        };
      }
      const promoClause = focusedProduct.promotion ? ` (${focusedProduct.promotion})` : '';
      return {
        reply: `Excelente decisión${addr}. ${cheapestNote ? `${cheapestNote} ` : ''}${focusedProduct.name} (${typeLabel(focusedProduct.type)}) tiene un valor oficial de ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}${promoClause} y figura como ${availabilityText(focusedProduct)}.\n\nPara ser transparente contigo, en este momento no hay un enlace de pago ni agenda automática configurado en el catálogo, así que no puedo confirmar reservas, cobros ni pagos desde aquí.\n\nEl siguiente paso es coordinarlo directamente con el equipo humano de ${biz.name}. He dejado esta conversación preparada para atención humana; si además quieres que te contacten, por favor indícame tu nombre, teléfono o correo y confírmame si autorizas su registro.`,
        engineUsed: 'local',
        intent: 'interes_compra',
        matchedProductIds: [focusedProduct.id],
        shouldCaptureLead: false,
        suggestedFollowUpReason: `Quiere contratar ${focusedProduct.name}; coordinar cierre humano`,
        requiresHuman: true,
        ...extracted,
      };
    }

    // Combined multi-intent or specific dimension query for a single catalog item
    if (hasAnyRequestedDim) {
      const built = buildSingleProductMultiIntentReply({
        product: focusedProduct,
        bizName: biz.name,
        addr,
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

    // General single-product mention
    const promoClause = focusedProduct.promotion
      ? `\n• Promoción vigente registrada: ${focusedProduct.promotion}.`
      : '';
    const linkClause = focusedProduct.purchaseUrl
      ? `\n• Enlace oficial: ${focusedProduct.purchaseUrl}`
      : '';
    return {
      reply: `Sobre ${focusedProduct.name} (${typeLabel(focusedProduct.type)} · ${focusedProduct.category}):\n\n• Descripción registrada: ${focusedProduct.description}\n• Valor oficial individual: ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}\n• Disponibilidad: ${availabilityText(focusedProduct)}\n• Planes incluidos: sin planes ni modalidades diferenciados registrados.${promoClause}${linkClause}\n\n¿Te gustaría evaluar si se ajusta a tu caso, revisar otra alternativa o coordinar el siguiente paso?`,
      engineUsed: 'local',
      intent: 'consulta_producto',
      matchedProductIds: [focusedProduct.id],
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 8. Multi-intent query WITHOUT a specific product named (e.g. "Hola, descríbeme el producto, el precio y los planes incluidos")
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
        intent: 'consulta_detalle',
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

    return {
      reply: `${intro}\n\n${formatGroupedCatalog(availableCatalog, { includePlansNote: false, showDetailedDimensions: true }, input.faqs)}\n\nImportante: no existen planes diferenciados (como básico, pro o premium) ni entregables adicionales fuera de lo descrito arriba. Indícame cuál de estas opciones te interesa y me concentro únicamente en ella, o dime si deseas hablar con un asesor humano.`,
      engineUsed: 'local',
      intent: 'consulta_detalle',
      matchedProductIds: availableCatalog.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: `Consultó ${askedSummary.join(', ')} del catálogo`,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 9. Purchase intent with no product specified
  if (showsBuyIntent && availableCatalog.length > 0) {
    const options = availableCatalog
      .slice(0, 4)
      .map((p) => `• ${p.name} (${typeLabel(p.type)} — ${formatMoneySimple(p.price, p.currency)})`)
      .join('\n');
    return {
      reply: `Con mucho gusto te ayudo a comenzar${addr}. Para orientarte correctamente sin confirmar pagos ni reservas antes de tiempo, ¿cuál de nuestras opciones registradas te interesa?\n\n${options}\n\nCuando me indiques cuál es (o si prefieres la más económica), te compartiré el estado real de disponibilidad y el paso siguiente.`,
      engineUsed: 'local',
      intent: 'interes_compra',
      matchedProductIds: availableCatalog.slice(0, 4).map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Expresó intención de compra sin indicar opción específica',
      requiresHuman: false,
      ...extracted,
    };
  }

  // 10. Explicit FAQ match
  if (!asksServices && !asksProducts && !asksCatalog) {
    const faqMatch = findMatchingFaq(input.userMessage, input.faqs);
    if (faqMatch) {
      return {
        reply: `${faqMatch.answer}\n\n¿Deseas revisar alguno de nuestros productos o servicios o prefieres conversar con un asesor humano?`,
        engineUsed: 'local',
        intent: 'pregunta_frecuente',
        matchedProductIds: focusedProduct ? [focusedProduct.id] : [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: null,
        requiresHuman: false,
        ...extracted,
      };
    }
  }

  // 11. Listing services specifically
  if (asksServices && !asksProducts) {
    const services = availableCatalog.filter((p) => p.type === 'servicio');
    const productsCount = availableCatalog.filter((p) => p.type === 'producto').length;
    if (services.length === 0) {
      return {
        reply: `En este momento no tenemos servicios activos registrados en el catálogo de ${biz.name}, así que no voy a inventar opciones ni precios. He dejado marcada tu consulta por si deseas confirmarlo con una persona del equipo.`,
        engineUsed: 'local',
        intent: 'consulta_producto',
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
      intent: asksPrice ? 'consulta_precio' : 'consulta_producto',
      matchedProductIds: services.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 12. Products / full catalog / general price list (organized and distinguishing Producto vs Servicio!)
  if (asksProducts || asksCatalog || asksPrice) {
    if (availableCatalog.length === 0) {
      return {
        reply: `En este momento el catálogo de ${biz.name} no tiene productos ni servicios publicados, así que no inventaré precios ni existencias. ¿Deseas que pase tu mensaje a atención humana para darte información oficial?`,
        engineUsed: 'local',
        intent: 'consulta_producto',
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
      matchedProductIds: availableCatalog.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: asksPrice ? 'Solicitó información de precios y catálogo' : null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 13. Greeting
  if (isGreeting) {
    return {
      reply: `${biz.welcomeMessage || `¡Hola${addr}! Soy SELLER JAIR, asistente comercial de ${biz.name}.`}\n\nPuedo contarte qué productos y servicios están disponibles, precios reales del catálogo, comparar opciones o resolver tus dudas con honestidad. ¿Qué necesitas hoy?`,
      engineUsed: 'local',
      intent: 'saludo',
      matchedProductIds: [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 14. Missing info / Nonexistent product detection (NO hallucination, honest handoff)
  const keywords = extractKeywords(input.userMessage);
  const looksLikeCatalogAsk =
    keywords.length > 0 &&
    /(tienen|venden|ofrecen|manejan|hay|busco|necesito|hacen|disponible|curso|taller|libro|plan|paquete|asesoria|terapia|software|app|camisa|zapato|celular|laptop|servicio|producto|precio|cuesta|vale|incluye|\?)/.test(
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
      matchedProductIds: [],
      shouldCaptureLead: false,
      suggestedFollowUpReason: 'Consultó información o producto no registrado en el catálogo',
      requiresHuman: true,
      ...extracted,
    };
  }

  // 15. General calm fallback
  return {
    reply: `Gracias por escribirnos${addr}. Para ayudarte con información precisa —sin inventar nada que no esté en nuestro catálogo— puedes preguntarme por los productos o servicios disponibles, sus precios, qué incluye alguna opción, si tiene planes diferenciados o solicitar atención con una persona del equipo.`,
    engineUsed: 'local',
    intent: 'general',
    matchedProductIds: [],
    shouldCaptureLead: false,
    suggestedFollowUpReason: null,
    requiresHuman: false,
    ...extracted,
  };
}
