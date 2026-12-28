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
  'ofrece', 'venden', 'vende', 'manejan', 'maneja', 'cuesta', 'vale',
  'cuanto', 'cuanta', 'precio', 'costo', 'valor', 'tarifa', 'incluye',
  'trae', 'consiste', 'trata', 'comenzar', 'empezar', 'iniciar', 'pagar',
  'pago', 'pagos', 'medio', 'medios', 'metodo', 'metodos', 'forma', 'formas',
  'caro', 'cara', 'costoso', 'costosa', 'elevado', 'elevada', 'contratar',
  'contratarla', 'contratarlo', 'comprar', 'comprarla', 'comprarlo',
  'adquirir', 'adquirirla', 'adquirirlo', 'tomarla', 'tomarlo', 'agendar',
  'agendarla', 'reservar', 'reservarla', 'hablar', 'persona', 'humano',
  'asesor', 'alguien', 'tengo', 'duda', 'dudas', 'informacion', 'info',
  'servicio', 'servicios', 'producto', 'productos', 'catalogo', 'opciones',
  'usted', 'ustedes', 'nosotros', 'mio', 'mia', 'tuyo', 'tuya',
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

function availabilityText(p: EngineCatalogItem): string {
  if (!p.available) return 'no está disponible por el momento';
  if (p.stock === null) return 'disponible';
  if (p.stock > 0) return `disponible (${p.stock} ${p.stock === 1 ? 'cupo/unidad' : 'cupos/unidades'} registrados)`;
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

  // Slight boost if exact unique phrase fragment appears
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

function matchUnambiguousProduct(text: string, catalog: EngineCatalogItem[]): EngineCatalogItem | null {
  const msgNorm = normalizeText(text);
  const exactHits = catalog.filter((p) => {
    const nameNorm = normalizeText(p.name);
    return nameNorm.length >= 4 && msgNorm.includes(nameNorm);
  });
  // If more than one catalog item is explicitly named (e.g. focal product + alternative),
  // treat this turn as ambiguous so we keep the customer's original focal product.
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

  // 1. Prefer the most recent unambiguous product named directly by the customer
  for (let i = history.length - 1; i >= start; i--) {
    if (history[i].sender !== 'cliente') continue;
    const hit = matchUnambiguousProduct(history[i].text, catalog);
    if (hit) return hit;
  }

  // 2. Otherwise fall back to the most recent unambiguous single-product assistant turn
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

function pickGreetingName(contactName?: string): string {
  if (!contactName) return '';
  const lower = contactName.trim().toLowerCase();
  if (lower === 'visitante' || lower === 'cliente de prueba' || lower === 'cliente') return '';
  return contactName.trim();
}

function formatShortOptionLine(p: EngineCatalogItem): string {
  const promo = p.promotion ? ` (${p.promotion})` : '';
  return `• ${p.name}: ${formatMoneySimple(p.price, p.currency)} — ${p.description}${promo}`;
}

export function runConversationalLocalEngine(input: LocalEngineInput): SellerAIReply {
  const q = normalizeText(input.userMessage);
  const extracted = extractContactData(input.userMessage);
  const name = pickGreetingName(input.contactName);
  const addr = name ? `, ${name}` : '';
  const biz = input.business;
  const availableCatalog = input.catalog.filter((p) => p.available);

  // Exclude current user message when searching prior history
  const priorHistory =
    input.history.length > 0 &&
    input.history[input.history.length - 1].sender === 'cliente' &&
    normalizeText(input.history[input.history.length - 1].text) === q
      ? input.history.slice(0, -1)
      : input.history;

  // Intent signals (ordered cleanly without collisions)
  const wantsHuman =
    /(hablar con (una |un )?(persona|humano|asesor|alguien|encargado|representante)|persona real|asesor humano|atencion humana|agente humano|necesito un humano|quiero un asesor|llamar|hablar con jair|hablar con el director|queja|reclamo|urgente|soporte humano)/.test(q);

  const asksPaymentMethods =
    /(medios? de pago|metodos? de pago|formas? de pago|como (se |puedo )?paga|donde pago|aceptan (tarjeta|nequi|daviplata|pse|efectivo|transferencia|paypal|credito|debito)|transferencia bancaria|nequi|daviplata|pse|wompi|mercado pago|stripe|paypal|cuotas|financiacion|pago contra entrega)/.test(q);

  const hasObjection =
    /(caro|cara|costoso|costosa|elevado|elevada|muy alto|mucho dinero|no tengo (plata|dinero|presupuesto)|presupuesto|vale la pena|por que deberia|justifica|no estoy segur|dudo|tengo dudas sobre|pensarlo|mas tarde|sin tiempo|no se si me sirve|garantia|descuento)/.test(q);

  const showsBuyIntent =
    /(quiero (contratar|comprar|adquirir|tomar|empezar|inscribirme|reservar|agendar|esta|este)|contratarl[ao]|comprarl[ao]|adquirirl[ao]|agendarl[ao]|reservarl[ao]|tomarl[ao]|lo llevo|la llevo|como (puedo )?(comenzar|empezar|iniciar|contratar|comprar|adquirir|inscribirme)|pasos para (contratar|comprar|empezar|comenzar)|estoy list[ao]|me animo)/.test(q);

  const asksDetails =
    /(que incluye|que trae|que abarca|que contiene|en que consiste|de que trata|cuales son los detalles|dame detalles|mas detalles|mas informacion|caracteristicas|beneficios|duracion|que se hace en|como es la sesion|como es el servicio|como es el producto|como funciona (esa|ese|esta|este|la |el ))/.test(q);

  const asksPrice =
    /(cuanto cuesta|cuanto vale|cuanto sale|cual es el precio|cual es el costo|cual es el valor|que precio|que costo|que valor|tarifa|inversion|precio de|costo de|valor de|\bprecio\b|\bcosto\b|\bcuesta\b|\bvale\b)/.test(q);

  const asksServices =
    /(que servicios|cuales servicios|servicios (ofrecen|tienen|manejan|hay|disponibles)|que tipo de servicios|lista de servicios|\bservicios\b)/.test(q);

  const asksProducts =
    /(que productos|cuales productos|productos (ofrecen|tienen|venden|hay|disponibles)|lista de productos|\bproductos\b)/.test(q);

  const asksCatalog =
    /(que ofrecen|que tienen|que venden|que manejan|catalogo|opciones disponibles|que hay disponible|ver opciones)/.test(q);

  const isGreeting =
    /^(hola|buenos dias|buenas tardes|buenas noches|buenas|saludos|que tal|hey|como estas)\b/.test(q) &&
    extractKeywords(input.userMessage).length <= 2 &&
    !asksServices &&
    !asksProducts &&
    !asksCatalog &&
    !asksPrice &&
    !asksPaymentMethods &&
    !wantsHuman;

  const hasAnaphora =
    /(\besa\b|\bese\b|\beso\b|\besta\b|\beste\b|\bella\b|contratarl[ao]|comprarl[ao]|adquirirl[ao]|agendarl[ao]|reservarl[ao]|tomarl[ao]|la sesion|el servicio|el producto|la guia|el manual|incluye|costosa|costoso|cara|caro|comenzar|empezar)/.test(q);

  // Resolve products
  const directMatches = findDirectProductMatches(input.userMessage, input.catalog);
  const contextProduct =
    directMatches.length === 0 && (hasAnaphora || asksDetails || asksPrice || hasObjection || showsBuyIntent)
      ? resolveContextProduct(priorHistory, input.catalog)
      : null;

  const focusedProduct = directMatches[0] ?? contextProduct ?? null;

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
      reply: `Gracias por compartir tu ${sharedWhat}${extracted.detectedName ? `, ${extracted.detectedName}` : addr}. Para cuidar tu privacidad, solo registraré esos datos en el CRM de ${biz.name} si confirmas que nos autorizas utilizarlos para atender tu consulta y dar seguimiento.\n\nMientras tanto, ¿deseas avanzar con algún servicio en especial o prefieres que un asesor humano retome la conversación?`,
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

  // 4. Objection handling (empathetic, consultative, value-based, alternative without pressure)
  if (hasObjection) {
    if (focusedProduct) {
      const lowerAlt = availableCatalog
        .filter((p) => p.id !== focusedProduct.id && p.price < focusedProduct.price)
        .sort((a, b) => a.price - b.price)[0];

      const altSentence = lowerAlt
        ? `\n\nSi prefieres comenzar con una inversión menor, también tenemos registrada la opción ${lowerAlt.name} (${formatMoneySimple(lowerAlt.price, lowerAlt.currency)}), enfocada en: ${lowerAlt.description}`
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

  // 5. Purchase intent / "how do I start?"
  if (showsBuyIntent) {
    if (focusedProduct) {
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
          reply: `Me alegra que quieras avanzar con ${focusedProduct.name} (${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}, ${availabilityText(focusedProduct)})${addr}.\n\nEstos son los pasos para comenzar:\n1. Revisa los detalles en el enlace oficial registrado: ${focusedProduct.purchaseUrl}\n2. Realiza el proceso únicamente por ese canal oficial; yo no confirmo pagos ni ventas hasta que sean verificados externamente.\n3. Si deseas acompañamiento para resolver dudas antes de avanzar, dime si me autorizas registrar tus datos de contacto o te conecto con un asesor humano.`,
          engineUsed: 'local',
          intent: 'interes_compra',
          matchedProductIds: [focusedProduct.id],
          shouldCaptureLead: false,
          suggestedFollowUpReason: `Listo para comenzar con ${focusedProduct.name}`,
          requiresHuman: false,
          ...extracted,
        };
      }

      return {
        reply: `Excelente decisión${addr}. ${focusedProduct.name} tiene un valor oficial de ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)} y figura como ${availabilityText(focusedProduct)}.\n\nPara ser transparente contigo, en este momento no hay un enlace de pago ni agenda automática configurado en el catálogo, así que no puedo confirmar reservas, cobros ni pagos desde aquí.\n\nEl siguiente paso es coordinarlo directamente con el equipo humano de ${biz.name}. He dejado esta conversación preparada para atención humana; si además quieres que te contacten, por favor indícame tu nombre, teléfono o correo y confírmame si autorizas su registro.`,
        engineUsed: 'local',
        intent: 'interes_compra',
        matchedProductIds: [focusedProduct.id],
        shouldCaptureLead: false,
        suggestedFollowUpReason: `Quiere contratar ${focusedProduct.name}; coordinar cierre humano`,
        requiresHuman: true,
        ...extracted,
      };
    }

    if (availableCatalog.length > 0) {
      const options = availableCatalog
        .slice(0, 4)
        .map((p) => `• ${p.name} (${formatMoneySimple(p.price, p.currency)})`)
        .join('\n');
      return {
        reply: `Con mucho gusto te ayudo a comenzar${addr}. Para orientarte correctamente sin confirmar pagos ni reservas antes de tiempo, ¿cuál de nuestras opciones registradas te interesa?\n\n${options}\n\nCuando me indiques cuál es, te compartiré el estado real de disponibilidad y el paso siguiente.`,
        engineUsed: 'local',
        intent: 'interes_compra',
        matchedProductIds: availableCatalog.slice(0, 4).map((p) => p.id),
        shouldCaptureLead: false,
        suggestedFollowUpReason: 'Expresó intención de compra sin indicar opción específica',
        requiresHuman: false,
        ...extracted,
      };
    }
  }

  // 6. What does it include / details?
  if (asksDetails && focusedProduct) {
    const promoLine = focusedProduct.promotion
      ? `\n• Promoción registrada: ${focusedProduct.promotion}`
      : '';
    const linkLine = focusedProduct.purchaseUrl
      ? `\n• Enlace oficial: ${focusedProduct.purchaseUrl}`
      : '';
    return {
      reply: `Esto es exactamente lo que tenemos documentado sobre ${focusedProduct.name} (${focusedProduct.type === 'servicio' ? 'Servicio' : 'Producto'} de ${focusedProduct.category}):\n\n• Descripción registrada: ${focusedProduct.description}\n• Valor oficial: ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)}\n• Disponibilidad: ${availabilityText(focusedProduct)}${promoLine}${linkLine}\n\nNo tengo registrados entregables adicionales, horarios exactos ni condiciones técnicas más allá de esa descripción, y prefiero no inventarlos. Si deseas confirmar un detalle específico (por ejemplo fechas o modalidad), puedo pasarte con un asesor humano.`,
      engineUsed: 'local',
      intent: 'consulta_detalle',
      matchedProductIds: [focusedProduct.id],
      shouldCaptureLead: false,
      suggestedFollowUpReason: `Consultó qué incluye ${focusedProduct.name}`,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 7. Price inquiry (specific item or context item)
  if (asksPrice && focusedProduct) {
    const promoClause = focusedProduct.promotion
      ? ` En el catálogo también figura esta nota promocional: "${focusedProduct.promotion}".`
      : '';
    return {
      reply: `El valor oficial de ${focusedProduct.name} es ${formatMoneySimple(focusedProduct.price, focusedProduct.currency)} y actualmente está ${availabilityText(focusedProduct)}.${promoClause}\n\nSi quieres, te cuento qué incluye exactamente según lo registrado o te ayudo a evaluar si se adapta a lo que buscas.`,
      engineUsed: 'local',
      intent: 'consulta_precio',
      matchedProductIds: [focusedProduct.id],
      shouldCaptureLead: false,
      suggestedFollowUpReason: `Consultó precio de ${focusedProduct.name}`,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 8. Specific product match (general inquiry about a known catalog item)
  if (directMatches.length > 0 && !asksServices && !asksProducts && !asksCatalog) {
    const p = directMatches[0];
    const promoClause = p.promotion ? `\nPromoción vigente registrada: ${p.promotion}.` : '';
    const linkClause = p.purchaseUrl ? `\nEnlace oficial: ${p.purchaseUrl}` : '';
    return {
      reply: `Sobre ${p.name} (${p.type === 'servicio' ? 'Servicio' : 'Producto'} · ${p.category}): ${p.description}\n\nSu valor oficial es ${formatMoneySimple(p.price, p.currency)} y se encuentra ${availabilityText(p)}.${promoClause}${linkClause}\n\n¿Te gustaría saber si se ajusta a tu caso, revisar otra alternativa o coordinar el siguiente paso?`,
      engineUsed: 'local',
      intent: 'consulta_producto',
      matchedProductIds: [p.id],
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 9. Explicit FAQ match (only when question genuinely aligns with FAQ keywords)
  if (!asksServices && !asksProducts && !asksCatalog) {
    const faqMatch = findMatchingFaq(input.userMessage, input.faqs);
    if (faqMatch) {
      return {
        reply: `${faqMatch.answer}\n\n¿Deseas revisar alguno de nuestros servicios o prefieres conversar con un asesor humano?`,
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

  // 10. Listing services specifically
  if (asksServices) {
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
      reply: `Actualmente en ${biz.name} ofrecemos estos servicios oficiales:\n\n${services.map(formatShortOptionLine).join('\n\n')}${extraProductNote}\n\n¿Cuál se parece más a lo que necesitas hoy? Puedo explicarte en detalle qué incluye o ayudarte a decidir sin compromiso.`,
      engineUsed: 'local',
      intent: 'consulta_producto',
      matchedProductIds: services.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 11. Listing products specifically
  if (asksProducts) {
    const prods = availableCatalog.filter((p) => p.type === 'producto');
    const servicesCount = availableCatalog.filter((p) => p.type === 'servicio').length;
    if (prods.length === 0) {
      return {
        reply: `Por ahora no tenemos productos físicos o digitales cargados en el catálogo de ${biz.name}${servicesCount > 0 ? `, aunque sí contamos con ${servicesCount} ${servicesCount === 1 ? 'servicio disponible' : 'servicios disponibles'}` : ''}. ¿Te gustaría conocerlos o hablar con un asesor humano?`,
        engineUsed: 'local',
        intent: 'consulta_producto',
        matchedProductIds: [],
        shouldCaptureLead: false,
        suggestedFollowUpReason: null,
        requiresHuman: servicesCount === 0,
        ...extracted,
      };
    }
    const extraServiceNote =
      servicesCount > 0
        ? `\n\nSi buscas acompañamiento personalizado, también tenemos ${servicesCount} ${servicesCount === 1 ? 'servicio disponible' : 'servicios disponibles'}.`
        : '';
    return {
      reply: `Estos son los productos disponibles actualmente en ${biz.name}:\n\n${prods.map(formatShortOptionLine).join('\n\n')}${extraServiceNote}\n\nDime sobre cuál deseas conocer más detalles.`,
      engineUsed: 'local',
      intent: 'consulta_producto',
      matchedProductIds: prods.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 12. Full catalog or general price list
  if (asksCatalog || asksPrice) {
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
    return {
      reply: `Con gusto${addr}. Esto es lo que tenemos disponible hoy en ${biz.name}:\n\n${availableCatalog.map(formatShortOptionLine).join('\n\n')}\n\n¿Cuál llama más tu atención o qué objetivo estás buscando resolver?`,
      engineUsed: 'local',
      intent: asksPrice ? 'consulta_precio' : 'consulta_producto',
      matchedProductIds: availableCatalog.map((p) => p.id),
      shouldCaptureLead: false,
      suggestedFollowUpReason: asksPrice ? 'Solicitó lista de precios' : null,
      requiresHuman: false,
      ...extracted,
    };
  }

  // 13. Greeting
  if (isGreeting) {
    return {
      reply: `${biz.welcomeMessage || `¡Hola${addr}! Soy SELLER JAIR, asistente comercial de ${biz.name}.`}\n\nPuedo contarte qué servicios o productos están disponibles, precios reales del catálogo y resolver tus dudas con honestidad. ¿Qué necesitas hoy?`,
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
            .map((p) => `• ${p.name} (${formatMoneySimple(p.price, p.currency)})`)
            .join('\n')}`
        : '';
    return {
      reply: `Gracias por preguntar${addr}. Revisé el catálogo y las preguntas frecuentes oficiales de ${biz.name} y no tengo información registrada sobre eso, por lo que no voy a inventar disponibilidad, características ni precios.\n\nHe marcado esta conversación para revisión de un asesor humano, quien podrá confirmarte si existe fuera del catálogo o darte una orientación exacta.${altText}\n\n¿Te gustaría explorar alguna de estas opciones mientras tanto?`,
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
    reply: `Gracias por escribirnos${addr}. Para ayudarte con información precisa —sin inventar nada que no esté en nuestro catálogo— puedes preguntarme por los servicios disponibles, precios, qué incluye alguna opción o solicitar atención con una persona del equipo.`,
    engineUsed: 'local',
    intent: 'general',
    matchedProductIds: [],
    shouldCaptureLead: false,
    suggestedFollowUpReason: null,
    requiresHuman: false,
    ...extracted,
  };
}
