import { computeProductPricing, getPricingSettings } from './csvPricing.ts';
import { db, formatBrazilianPhone, getTierFromPoints, normalizePhone } from './db.ts';
import type { DeliveryMethod, PickupPoint, ProductItem, ShippingZone } from '../src/types.ts';

export interface AiProcessingResult {
  replyText: string;
  usedOpenAi: boolean;
  createdOrderNumber?: string;
  createdQuoteNumber?: string;
}

export function getActiveCatalog(): ProductItem[] {
  const settings = getPricingSettings();
  const rows = db.prepare(`SELECT * FROM products WHERE active = 1 ORDER BY category, id`).all() as any[];
  return rows.map((r) => computeProductPricing(r, settings));
}

export function getActivePickupPoints(): PickupPoint[] {
  const rows = db
    .prepare(`SELECT * FROM pickup_points WHERE active = 1 ORDER BY CASE WHEN city = 'Atibaia' THEN 0 ELSE 1 END, city, name`)
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    state: r.state,
    neighborhood: r.neighborhood,
    address: r.address,
    hours: r.hours,
    phone: r.phone,
    active: Boolean(r.active),
    createdAt: r.created_at,
  }));
}

export function getActiveShippingZones(): ShippingZone[] {
  const rows = db
    .prepare(`SELECT * FROM shipping_zones WHERE active = 1 ORDER BY fee ASC, id ASC`)
    .all() as any[];
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    city: r.city,
    maxKm: r.max_km !== null && r.max_km !== undefined ? Number(r.max_km) : null,
    fee: Number(r.fee || 0),
    estimatedDays: Number(r.estimated_days || 7),
    isFreeLocal: Boolean(r.is_free_local),
    active: Boolean(r.active),
    createdAt: r.created_at,
  }));
}

function getTierMultiplier(points: number): number {
  if (points >= 3000) return 2.0;
  if (points >= 1500) return 1.5;
  if (points >= 500) return 1.25;
  return 1.0;
}

export function createPrintOrderFromAgent(params: {
  phone: string;
  customerName: string;
  productId?: number;
  productQuery?: string;
  lots?: number;
  deliveryMethod?: DeliveryMethod;
  pickupPointId?: number;
  shippingZoneId?: number;
  deliveryAddress?: string;
  artworkNote?: string;
}): { ok: boolean; error?: string; orderNumber?: string; totalPrice?: number; productName?: string; deliveryLabel?: string; pointsEarned?: number } {
  const settings = getPricingSettings();
  const catalog = getActiveCatalog();
  const normalizedPhone = normalizePhone(params.phone);
  const customerName = String(params.customerName || '').trim() || formatBrazilianPhone(normalizedPhone);

  let product: ProductItem | undefined;
  if (params.productId) {
    product = catalog.find((p) => p.id === Number(params.productId));
  }
  if (!product && params.productQuery) {
    const q = params.productQuery.toLowerCase();
    product = catalog.find(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
    );
  }
  if (!product) {
    return { ok: false, error: 'Produto não encontrado no catálogo ativo.' };
  }

  let lots = Math.max(1, Math.min(50, Math.floor(Number(params.lots || 1))));
  let subtotal = Math.round(product.salePrice * lots * 100) / 100;

  if (subtotal < settings.minOrderValue) {
    const neededLots = Math.ceil(settings.minOrderValue / product.salePrice);
    return {
      ok: false,
      error: `O pedido mínimo na Megaflood é de R$ ${settings.minOrderValue.toFixed(2).replace('.', ',')}. Esse item sai por R$ ${product.salePrice.toFixed(2).replace('.', ',')} por lote; com ${neededLots} lote(s) o valor fica R$ ${(product.salePrice * neededLots).toFixed(2).replace('.', ',')}.`,
    };
  }

  const deliveryMethod: DeliveryMethod = params.deliveryMethod === 'entrega' ? 'entrega' : 'retirada';
  let shippingFee = 0;
  let pickupPointId: number | null = null;
  let pickupPointName: string | null = null;
  let shippingZoneId: number | null = null;
  let shippingZoneName: string | null = null;
  let deliveryAddress: string | null = params.deliveryAddress?.trim() || null;

  if (deliveryMethod === 'retirada') {
    const points = getActivePickupPoints();
    const chosen =
      (params.pickupPointId ? points.find((p) => p.id === Number(params.pickupPointId)) : null) ||
      points[0];
    if (chosen) {
      pickupPointId = chosen.id;
      pickupPointName = `${chosen.name} (${chosen.city}/${chosen.state})`;
    }
    shippingFee = 0;
  } else {
    const zones = getActiveShippingZones();
    const chosen =
      (params.shippingZoneId ? zones.find((z) => z.id === Number(params.shippingZoneId)) : null) ||
      zones[0];
    if (chosen) {
      shippingZoneId = chosen.id;
      shippingZoneName = chosen.name;
      shippingFee = Number(chosen.fee || 0);
    }
  }

  // Find or create CRM client
  let client = db.prepare(`SELECT * FROM clients WHERE phone = ? LIMIT 1`).get(normalizedPhone) as any;
  if (!client) {
    const ins = db
      .prepare(`INSERT INTO clients (name, phone, loyalty_points) VALUES (?, ?, 50)`)
      .run(customerName, normalizedPhone);
    client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(ins.lastInsertRowid);
    db.prepare(
      `INSERT INTO loyalty_transactions (client_id, type, points, description) VALUES (?, 'bonus', 50, 'Bônus de cadastro via Atendimento IA WhatsApp')`
    ).run(client.id);
  }

  const totalCost = Math.round(product.supplierCost * lots * 100) / 100;
  const totalPrice = Math.round((subtotal + shippingFee) * 100) / 100;
  const multiplier = getTierMultiplier(Number(client.loyalty_points || 0));
  const pointsEarned = Math.round(subtotal * settings.pointsPerReal * multiplier);

  const countRow = db.prepare(`SELECT COUNT(*) as c FROM orders`).get() as { c: number };
  const orderNumber = `MF-2026-${1042 + countRow.c + 1}`;
  const productSpecs = `${product.format} · ${product.paper} · ${product.finish}`;

  const orderRes = db
    .prepare(
      `INSERT INTO orders (
        order_number, client_id, customer_name, customer_phone,
        product_id, product_name, product_specs, quantity, unit_cost, subtotal,
        points_redeemed, loyalty_discount, shipping_fee,
        delivery_method, shipping_zone_id, pickup_point_id, pickup_point_name, shipping_zone_name, delivery_address,
        total_price, points_earned, status, payment_status, artwork_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'recebido', 'pendente', ?)`
    )
    .run(
      orderNumber,
      client.id,
      customerName,
      normalizedPhone,
      product.id,
      product.name,
      productSpecs,
      product.quantity * lots,
      totalCost,
      subtotal,
      shippingFee,
      deliveryMethod,
      shippingZoneId,
      pickupPointId,
      pickupPointName,
      shippingZoneName,
      deliveryAddress,
      totalPrice,
      pointsEarned,
      params.artworkNote?.trim() || 'Pedido gerado via Atendente IA WhatsApp.'
    );

  const orderId = Number(orderRes.lastInsertRowid);

  if (pointsEarned > 0) {
    db.prepare(`UPDATE clients SET loyalty_points = loyalty_points + ? WHERE id = ?`).run(
      pointsEarned,
      client.id
    );
    db.prepare(
      `INSERT INTO loyalty_transactions (client_id, order_id, type, points, description) VALUES (?, ?, 'earn', ?, ?)`
    ).run(client.id, orderId, pointsEarned, `Pontos acumulados no pedido ${orderNumber} (${multiplier}x)`);
  }

  db.prepare(`UPDATE conversations SET client_id = COALESCE(client_id, ?), display_name = ? WHERE phone = ?`).run(
    client.id,
    customerName,
    normalizedPhone
  );

  const deliveryLabel =
    deliveryMethod === 'retirada'
      ? `Retirada gratuita em ${pickupPointName || 'Ponto Megaflood'}`
      : `Entrega (${shippingZoneName || 'Motoboy / Frete'} — ${shippingFee === 0 ? 'Grátis' : `R$ ${shippingFee.toFixed(2).replace('.', ',')}`})`;

  return {
    ok: true,
    orderNumber,
    totalPrice,
    productName: `${product.quantity * lots} un. ${product.name}`,
    deliveryLabel,
    pointsEarned,
  };
}

export function createDigitalQuoteFromAgent(params: {
  phone: string;
  name: string;
  company?: string;
  serviceType: string;
  projectDetails: string;
  budgetRange?: string;
  desiredDeadline?: string;
}): { ok: boolean; quoteNumber: string } {
  const normalizedPhone = normalizePhone(params.phone);
  const name = String(params.name || '').trim() || formatBrazilianPhone(normalizedPhone);

  let client = db.prepare(`SELECT * FROM clients WHERE phone = ? LIMIT 1`).get(normalizedPhone) as any;
  if (!client) {
    const ins = db
      .prepare(`INSERT INTO clients (name, phone, company, loyalty_points) VALUES (?, ?, ?, 50)`)
      .run(name, normalizedPhone, params.company || null);
    client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(ins.lastInsertRowid);
  }

  const countRow = db.prepare(`SELECT COUNT(*) as c FROM digital_quotes`).get() as { c: number };
  const quoteNumber = `COT-2026-${2001 + countRow.c + 1}`;

  db.prepare(
    `INSERT INTO digital_quotes (
      quote_number, client_id, name, phone, company, service_type, source_path,
      budget_range, desired_deadline, has_domain, features_json, project_details, status
    ) VALUES (?, ?, ?, ?, ?, ?, '/whatsapp-ia', ?, ?, 0, '[]', ?, 'nova')`
  ).run(
    quoteNumber,
    client.id,
    name,
    normalizedPhone,
    params.company || null,
    params.serviceType || 'Projeto Digital',
    params.budgetRange || 'A definir',
    params.desiredDeadline || 'A combinar',
    params.projectDetails || 'Solicitado via WhatsApp IA.'
  );

  return { ok: true, quoteNumber };
}

function buildFallbackReply(
  messageText: string,
  phone: string,
  senderName: string
): AiProcessingResult {
  const settings = getPricingSettings();
  const catalog = getActiveCatalog();
  const pickupPoints = getActivePickupPoints();
  const zones = getActiveShippingZones();
  const lower = messageText.toLowerCase();

  // Check if user wants to place an order right now
  const orderIntent =
    lower.includes('quero pedir') ||
    lower.includes('fazer pedido') ||
    lower.includes('fechar pedido') ||
    lower.includes('pode pedir') ||
    lower.includes('gerar pedido') ||
    lower.includes('comprar') ||
    lower.includes('encomendar');

  // Match product from catalog
  const matchedProduct = catalog.find((p) => {
    const cat = p.category.toLowerCase();
    const nm = p.name.toLowerCase();
    if ((lower.includes('cartão') || lower.includes('cartao')) && cat.includes('cart')) return true;
    if ((lower.includes('panfleto') || lower.includes('folder') || lower.includes('flyer')) && cat.includes('panflet')) return true;
    if ((lower.includes('adesivo') || lower.includes('rótulo') || lower.includes('rotulo')) && cat.includes('adesiv')) return true;
    if (lower.includes('windbanner') && nm.includes('windbanner')) return true;
    if (lower.includes('banner') && nm.includes('banner')) return true;
    if (lower.includes('pasta') && nm.includes('pasta')) return true;
    if ((lower.includes('bloco') || lower.includes('receitu')) && nm.includes('bloco')) return true;
    if (lower.includes('tag') && nm.includes('tag')) return true;
    if ((lower.includes('sacola') || lower.includes('caixa') || lower.includes('embalag')) && cat.includes('embalag')) return true;
    return false;
  });

  if (orderIntent && matchedProduct) {
    const wantsDelivery = lower.includes('entreg') || lower.includes('motoboy') || lower.includes('frete');
    const chosenZone = zones.find((z) => lower.includes(z.city.toLowerCase())) || zones[0];
    const chosenPickup = pickupPoints.find((p) => lower.includes(p.city.toLowerCase())) || pickupPoints[0];

    const result = createPrintOrderFromAgent({
      phone,
      customerName: senderName,
      productId: matchedProduct.id,
      lots: 1,
      deliveryMethod: wantsDelivery ? 'entrega' : 'retirada',
      pickupPointId: chosenPickup?.id,
      shippingZoneId: chosenZone?.id,
      artworkNote: `Solicitado via WhatsApp: "${messageText.slice(0, 140)}"`,
    });

    if (result.ok && result.orderNumber) {
      return {
        usedOpenAi: false,
        createdOrderNumber: result.orderNumber,
        replyText: `Pedido confirmado! Gereii o pedido *${result.orderNumber}* na Megaflood:\n• Produto: ${result.productName}\n• Total: *R$ ${result.totalPrice!.toFixed(2).replace('.', ',')}*\n• Entrega: ${result.deliveryLabel}\n• Prazo estimado: *${settings.defaultDeliveryDays} dias úteis* (produção em SP + frete)\n• Clube Megaflood: você ganhou *+${result.pointsEarned} pontos*!\n\nVocê já pode acompanhar tudo no site usando o código *${result.orderNumber}* ou entrando com seu WhatsApp (código na hora, sem precisar de e-mail).`,
      };
    }

    if (result.error) {
      return {
        usedOpenAi: false,
        replyText: `Quase lá! ${result.error} Se quiser, posso fechar com a quantidade ajustada agora mesmo — é só confirmar se prefere retirada gratuita ou entrega!`,
      };
    }
  }

  // Check digital quote intent
  if (
    lower.includes('site') ||
    lower.includes('landing') ||
    lower.includes('sistema') ||
    lower.includes('inteligência artificial') ||
    lower.includes('automação')
  ) {
    const serviceType = lower.includes('landing')
      ? 'Landing Page de Alta Conversão'
      : lower.includes('sistema')
        ? 'Sistema Web Sob Medida'
        : lower.includes('ia') || lower.includes('inteligência')
          ? 'IA para Empresas'
          : 'Criação de Sites';

    if (orderIntent || lower.includes('orçamento') || lower.includes('cotação') || lower.includes('cotacao')) {
      const q = createDigitalQuoteFromAgent({
        phone,
        name: senderName,
        serviceType,
        projectDetails: messageText,
      });
      return {
        usedOpenAi: false,
        createdQuoteNumber: q.quoteNumber,
        replyText: `Perfeito! Registrei sua solicitação de cotação *${q.quoteNumber}* para *${serviceType}*! Nossa equipe vai preparar a proposta sob medida e enviar por aqui. Se quiser detalhar funcionalidades e prazo, você também pode preencher o formulário completo na página de ${serviceType} no nosso site.`,
      };
    }
    return {
      usedOpenAi: false,
      replyText: `Trabalhamos com *Criação de Sites, Landing Pages, Sistemas Web sob medida e IA para Empresas* em Atibaia e região! Para prepararmos sua cotação personalizada, me conte qual projeto precisa ou preencha o formulário de cotação no site megaflood.com.br.`,
    };
  }

  // Prazo / hoje / urgência
  if (lower.includes('prazo') || lower.includes('hoje') || lower.includes('dias') || lower.includes('demora') || lower.includes('quando')) {
    return {
      usedOpenAi: false,
      replyText: `Nosso prazo padrão de entrega para impressos é de *${settings.defaultDeliveryDays} dias úteis*, pois nossa produção parceira fica em São Paulo e inclui o transporte com segurança até Atibaia e pontos de retirada.\n\n• Pedido mínimo: *R$ ${settings.minOrderValue.toFixed(2).replace('.', ',')}*\n• Entrega em bairros próximos (até ${settings.freeDeliveryMaxKm} km): *Grátis*\n• Acima de ${settings.freeDeliveryMaxKm} km: motoboy/frete regional ou *retirada gratuita* nos nossos pontos em Atibaia, Bragança Paulista, Mairiporã e Jarinu.\n\nSe quiser, já posso tirar seu pedido agora mesmo!`,
    };
  }

  // Frete / entrega / retirada
  if (lower.includes('frete') || lower.includes('entreg') || lower.includes('retir') || lower.includes('motoboy') || lower.includes('endereço') || lower.includes('cidade')) {
    const cities = Array.from(new Set(pickupPoints.map((p) => p.city))).join(', ');
    const zonesList = zones
      .map((z) => `• ${z.name}: ${z.fee === 0 ? '*Grátis*' : `R$ ${z.fee.toFixed(2).replace('.', ',')}`}`)
      .join('\n');
    return {
      usedOpenAi: false,
      replyText: `Funciona assim a entrega na Megaflood:\n\n*1. Entrega no Endereço (prazo ${settings.defaultDeliveryDays} dias úteis):*\n${zonesList}\n\n*2. Pontos de Retirada (100% Grátis):*\nTemos pontos ativos em *${cities}*!\n\nLembrando que o pedido mínimo é de *R$ ${settings.minOrderValue.toFixed(2).replace('.', ',')}*. Qual produto gostaria de orçar ou pedir?`,
    };
  }

  // Specific product price inquiry
  if (matchedProduct) {
    return {
      usedOpenAi: false,
      replyText: `Temos sim! *${matchedProduct.name}*\n• Tiragem: ${matchedProduct.quantity.toLocaleString('pt-BR')} un. (${matchedProduct.format} · ${matchedProduct.paper})\n• Valor: *R$ ${matchedProduct.salePrice.toFixed(2).replace('.', ',')}*\n• Prazo: *${settings.defaultDeliveryDays} dias úteis* | Pedido mínimo: R$ ${settings.minOrderValue.toFixed(2).replace('.', ',')}\n• Retirada grátis em Atibaia e outras cidades, ou entrega grátis até ${settings.freeDeliveryMaxKm} km!\n\nSe quiser que eu já gere o pedido para você acompanhar no site, basta responder *"quero pedir ${matchedProduct.name.split(' ')[0].toLowerCase()}"* informando se prefere retirada ou entrega!`,
    };
  }

  // General greeting / catalog overview
  const topProducts = catalog
    .slice(0, 5)
    .map((p) => `• ${p.name} (${p.quantity} un.): *R$ ${p.salePrice.toFixed(2).replace('.', ',')}*`)
    .join('\n');

  return {
    usedOpenAi: false,
    replyText: `Olá${senderName && !senderName.startsWith('+') ? ` ${senderName.split(' ')[0]}` : ''}! Sou a atendente virtual da *Megaflood Gráfica Online & Digital*.\n\nAlguns dos nossos impressos mais pedidos (prazo *${settings.defaultDeliveryDays} dias úteis* | mínimo *R$ ${settings.minOrderValue.toFixed(2).replace('.', ',')}*):\n${topProducts}\n\n• Entrega *grátis* até ${settings.freeDeliveryMaxKm} km em Atibaia, motoboy/frete acima disso ou *retirada grátis* em Atibaia, Bragança Paulista, Mairiporã e Jarinu.\n• Também fazemos *Sites, Landing Pages, Sistemas e IA para Empresas* sob cotação.\n\nMe diga o que você precisa que eu já passo o valor ou tiro seu pedido por aqui mesmo!`,
  };
}

export async function processIncomingWhatsAppWithAI(params: {
  conversationId: number;
  phone: string;
  senderName: string;
  messageText: string;
}): Promise<AiProcessingResult> {
  const settings = getPricingSettings();
  const apiKey = process.env.OPENAI_API_KEY?.trim();

  // If OPENAI_API_KEY is not configured yet, run intelligent local fallback so preview works seamlessly
  if (!apiKey) {
    return buildFallbackReply(params.messageText, params.phone, params.senderName);
  }

  try {
    const catalog = getActiveCatalog();
    const pickupPoints = getActivePickupPoints();
    const zones = getActiveShippingZones();

    // Load last 10 messages of conversation for context
    const recentRows = db
      .prepare(
        `SELECT direction, body FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 10`
      )
      .all(params.conversationId) as Array<{ direction: string; body: string }>;
    recentRows.reverse();

    const catalogSummary = catalog
      .map(
        (p) =>
          `[ID:${p.id}] ${p.name} | Cat: ${p.category} | ${p.quantity} un. | ${p.format}, ${p.paper}, ${p.finish} | Preço: R$ ${p.salePrice.toFixed(2)}`
      )
      .join('\n');

    const pickupSummary = pickupPoints
      .map((p) => `[ID:${p.id}] ${p.name} — ${p.city}/${p.state} (${p.neighborhood}, ${p.address}) | ${p.hours}`)
      .join('\n');

    const zoneSummary = zones
      .map(
        (z) =>
          `[ID:${z.id}] ${z.name} (${z.city}) | Taxa: ${z.fee === 0 ? 'GRÁTIS' : `R$ ${z.fee.toFixed(2)}`} | Prazo: ${z.estimatedDays} dias úteis`
      )
      .join('\n');

    const systemContent = `${settings.openaiSystemPrompt}

DADOS AO VIVO DA LOJA MEGAFLOOD:
- Prazo padrão: ${settings.defaultDeliveryDays} dias úteis (produção na Futura em SP + transporte).
- Pedido mínimo: R$ ${settings.minOrderValue.toFixed(2).replace('.', ',')}.
- Entrega grátis até ${settings.freeDeliveryMaxKm} km em bairros próximos de Atibaia.
- Cliente atual no WhatsApp: Nome="${params.senderName}", Telefone="${params.phone}".

CATÁLOGO ATIVO:
${catalogSummary}

PONTOS DE RETIRADA (GRÁTIS):
${pickupSummary}

ZONAS DE FRETE / MOTOBOY:
${zoneSummary}

INSTRUÇÃO IMPORTANTE:
Quando o cliente confirmar que quer comprar/pedir um produto gráfico (e o valor atender o mínimo de R$ ${settings.minOrderValue.toFixed(2)}), CHAME a função create_print_order para gerar o pedido real no sistema e informe o número do pedido (ex: MF-2026-XXXX) para ele consultar no site depois!
Quando o cliente quiser orçamento de Site, Landing Page, Sistema ou IA, CHAME create_digital_quote.`;

    const messages: any[] = [
      { role: 'system', content: systemContent },
      ...recentRows.map((m) => ({
        role: m.direction === 'inbound' ? 'user' : 'assistant',
        content: m.body,
      })),
    ];

    // Ensure latest user message is present
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg || lastMsg.role !== 'user' || lastMsg.content !== params.messageText) {
      messages.push({ role: 'user', content: params.messageText });
    }

    const tools = [
      {
        type: 'function',
        function: {
          name: 'create_print_order',
          description:
            'Cria um pedido real de produto gráfico no banco de dados Megaflood para o cliente acompanhar no site. Só chame quando o cliente confirmar o pedido.',
          parameters: {
            type: 'object',
            properties: {
              productId: { type: 'number', description: 'ID do produto no catálogo ativo' },
              lots: { type: 'number', description: 'Quantidade de lotes (padrão 1)' },
              customerName: { type: 'string', description: 'Nome completo do cliente' },
              deliveryMethod: {
                type: 'string',
                enum: ['retirada', 'entrega'],
                description: 'retirada em ponto grátis ou entrega no endereço',
              },
              pickupPointId: { type: 'number', description: 'ID do ponto de retirada se deliveryMethod=retirada' },
              shippingZoneId: { type: 'number', description: 'ID da zona de frete se deliveryMethod=entrega' },
              deliveryAddress: { type: 'string', description: 'Endereço completo se deliveryMethod=entrega' },
              artworkNote: { type: 'string', description: 'Observações sobre arte ou acabamento' },
            },
            required: ['productId', 'customerName', 'deliveryMethod'],
          },
        },
      },
      {
        type: 'function',
        function: {
          name: 'create_digital_quote',
          description:
            'Registra uma cotação de serviço digital (Criação de Sites, Landing Page, Sistemas ou IA para Empresas) para o administrador orçar posteriormente.',
          parameters: {
            type: 'object',
            properties: {
              name: { type: 'string', description: 'Nome do cliente' },
              company: { type: 'string', description: 'Empresa do cliente (opcional)' },
              serviceType: { type: 'string', description: 'Tipo de serviço digital' },
              projectDetails: { type: 'string', description: 'Descrição do que o cliente precisa' },
              budgetRange: { type: 'string', description: 'Faixa de orçamento se informada' },
              desiredDeadline: { type: 'string', description: 'Prazo desejado se informado' },
            },
            required: ['name', 'serviceType', 'projectDetails'],
          },
        },
      },
    ];

    let createdOrderNumber: string | undefined;
    let createdQuoteNumber: string | undefined;

    for (let round = 0; round < 3; round++) {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: settings.openaiModel || 'gpt-4o-mini',
          messages,
          tools,
          tool_choice: 'auto',
          temperature: 0.4,
        }),
      });

      if (!response.ok) {
        console.error('OpenAI API error:', response.status, await response.text());
        return buildFallbackReply(params.messageText, params.phone, params.senderName);
      }

      const data = (await response.json()) as any;
      const choice = data.choices?.[0]?.message;
      if (!choice) {
        return buildFallbackReply(params.messageText, params.phone, params.senderName);
      }

      if (choice.tool_calls && choice.tool_calls.length > 0) {
        messages.push(choice);
        for (const tc of choice.tool_calls) {
          let args: any = {};
          try {
            args = JSON.parse(tc.function.arguments || '{}');
          } catch {
            args = {};
          }

          let toolResult: any = { ok: false, error: 'Ferramenta desconhecida' };
          if (tc.function.name === 'create_print_order') {
            toolResult = createPrintOrderFromAgent({
              phone: params.phone,
              customerName: args.customerName || params.senderName,
              productId: args.productId,
              lots: args.lots || 1,
              deliveryMethod: args.deliveryMethod || 'retirada',
              pickupPointId: args.pickupPointId,
              shippingZoneId: args.shippingZoneId,
              deliveryAddress: args.deliveryAddress,
              artworkNote: args.artworkNote,
            });
            if (toolResult.ok && toolResult.orderNumber) {
              createdOrderNumber = toolResult.orderNumber;
            }
          } else if (tc.function.name === 'create_digital_quote') {
            toolResult = createDigitalQuoteFromAgent({
              phone: params.phone,
              name: args.name || params.senderName,
              company: args.company,
              serviceType: args.serviceType,
              projectDetails: args.projectDetails,
              budgetRange: args.budgetRange,
              desiredDeadline: args.desiredDeadline,
            });
            if (toolResult.ok && toolResult.quoteNumber) {
              createdQuoteNumber = toolResult.quoteNumber;
            }
          }

          messages.push({
            role: 'tool',
            tool_call_id: tc.id,
            content: JSON.stringify(toolResult),
          });
        }
        continue;
      }

      const replyText = String(choice.content || '').trim();
      if (replyText) {
        return {
          replyText,
          usedOpenAi: true,
          createdOrderNumber,
          createdQuoteNumber,
        };
      }
      break;
    }

    return buildFallbackReply(params.messageText, params.phone, params.senderName);
  } catch (err) {
    console.error('OpenAI agent failed, falling back:', err);
    return buildFallbackReply(params.messageText, params.phone, params.senderName);
  }
}

export function getOpenAiAgentStatus() {
  const settings = getPricingSettings();
  return {
    apiConfigured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 10),
    enabled: settings.openaiEnabled,
    model: settings.openaiModel,
    systemPrompt: settings.openaiSystemPrompt,
  };
}
