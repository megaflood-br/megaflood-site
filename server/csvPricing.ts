import type { PricingSettings, ProductItem } from '../src/types.ts';
import { db } from './db.ts';

export interface ParsedCsvProduct {
  sku: string;
  category: string;
  name: string;
  format: string;
  paper: string;
  finish: string;
  quantity: number;
  supplierCost: number;
  productionDays: number;
}

const CATEGORY_DEFAULT_IMAGES: Record<string, string> = {
  'Cartões de Visita': '/src/assets/images/product_business_cards_1795915262113.jpg',
  'Panfletos e Folders': '/src/assets/images/product_flyers_brochures_1795915260232.jpg',
  'Adesivos e Rótulos': '/src/assets/images/product_vinyl_stickers_1795915261871.jpg',
  'Embalagens e Sacolas': '/src/assets/images/product_banners_packaging_1795915264388.jpg',
};

export const DEFAULT_OPENAI_SYSTEM_PROMPT = `Você é a atendente virtual oficial da Megaflood Gráfica Online e Soluções Digitais em Atibaia-SP.
Regras obrigatórias do atendimento:
- Prazo padrão de entrega de impressos: 7 dias úteis (produção na gráfica parceira em São Paulo + transporte).
- Pedido mínimo para impressos: R$ 50,00 por pedido.
- Entrega grátis em bairros próximos até 5 km em Atibaia. Acima de 5 km, há taxa de motoboy/frete regional ou retirada gratuita em um dos nossos pontos de retirada em Atibaia e outras cidades.
- Clientes ganham pontos no Clube Megaflood em cada pedido e podem consultar o status em tempo real no site megaflood.com.br usando o número do pedido (ex: MF-2026-1042) ou acessando com código via WhatsApp.
- Sempre use as ferramentas disponíveis para consultar preços reais do catálogo, listar pontos de retirada/frete, criar pedidos reais de impressos quando o cliente confirmar produto/quantidade/nome/forma de entrega, ou registrar cotações para criação de sites, landing pages, sistemas e IA.
- Seja cordial, objetiva, clara e responda sempre em português do Brasil.`;

export function pickImageForCategory(category: string): string {
  const normalized = category.toLowerCase();
  if (normalized.includes('cart')) return CATEGORY_DEFAULT_IMAGES['Cartões de Visita'];
  if (normalized.includes('panflet') || normalized.includes('folder') || normalized.includes('flyer')) {
    return CATEGORY_DEFAULT_IMAGES['Panfletos e Folders'];
  }
  if (normalized.includes('adesiv') || normalized.includes('rótul') || normalized.includes('rotul')) {
    return CATEGORY_DEFAULT_IMAGES['Adesivos e Rótulos'];
  }
  return CATEGORY_DEFAULT_IMAGES['Embalagens e Sacolas'];
}

export function getPricingSettings(): PricingSettings {
  const rows = db.prepare(`SELECT key, value FROM settings`).all() as Array<{ key: string; value: string }>;
  const map = new Map(rows.map((r) => [r.key, r.value]));

  let categoryMargins: Record<string, number> = {};
  try {
    categoryMargins = JSON.parse(map.get('category_margins') || '{}');
  } catch {
    categoryMargins = {};
  }

  return {
    globalMarginPercent: Number(map.get('global_margin_percent') ?? '48'),
    categoryMargins,
    pointsPerReal: Number(map.get('points_per_real') ?? '1'),
    pointValueReais: Number(map.get('point_value_reais') ?? '0.05'),
    autoNotifyOrderStatus: map.get('auto_notify_order_status') !== 'false',
    autoNotifyPaymentReminder: map.get('auto_notify_payment_reminder') !== 'false',
    minOrderValue: Number(map.get('min_order_value') ?? '50'),
    defaultDeliveryDays: Number(map.get('default_delivery_days') ?? '7'),
    freeDeliveryMaxKm: Number(map.get('free_delivery_max_km') ?? '5'),
    openaiEnabled: map.get('openai_enabled') !== 'false',
    openaiModel: map.get('openai_model') || process.env.OPENAI_MODEL || 'gpt-4o-mini',
    openaiSystemPrompt: map.get('openai_system_prompt') || DEFAULT_OPENAI_SYSTEM_PROMPT,
  };
}

export function computeProductPricing(
  raw: {
    id: number;
    sku: string;
    category: string;
    name: string;
    format: string;
    paper: string;
    finish: string;
    quantity: number;
    supplier_cost: number;
    custom_margin_percent: number | null;
    production_days: number;
    image_url: string;
    active: number;
  },
  settings: PricingSettings
): ProductItem {
  const effectiveMargin =
    raw.custom_margin_percent !== null && raw.custom_margin_percent !== undefined
      ? Number(raw.custom_margin_percent)
      : settings.categoryMargins[raw.category] !== undefined
        ? Number(settings.categoryMargins[raw.category])
        : settings.globalMarginPercent;

  const supplierCost = Number(raw.supplier_cost);
  const salePrice = Math.round(supplierCost * (1 + effectiveMargin / 100) * 100) / 100;
  const estimatedProfit = Math.round((salePrice - supplierCost) * 100) / 100;

  return {
    id: raw.id,
    sku: raw.sku,
    category: raw.category,
    name: raw.name,
    format: raw.format,
    paper: raw.paper,
    finish: raw.finish,
    quantity: Number(raw.quantity),
    supplierCost,
    customMarginPercent: raw.custom_margin_percent !== null ? Number(raw.custom_margin_percent) : null,
    effectiveMarginPercent: effectiveMargin,
    salePrice,
    estimatedProfit,
    productionDays: settings.defaultDeliveryDays || Number(raw.production_days) || 7,
    imageUrl: raw.image_url,
    active: Boolean(raw.active),
  };
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseBrazilianNumber(raw: string): number {
  const cleaned = raw.replace(/[R$\s]/g, '').trim();
  if (!cleaned) return NaN;
  if (cleaned.includes(',') && cleaned.includes('.')) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  if (cleaned.includes(',')) {
    return Number(cleaned.replace(',', '.'));
  }
  return Number(cleaned);
}

export function parseFuturaCsv(csvContent: string): { items: ParsedCsvProduct[]; errors: string[] } {
  const lines = csvContent
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { items: [], errors: ['O arquivo CSV precisa conter cabeçalho e pelo menos uma linha de produto.'] };
  }

  const headerLine = lines[0];
  const delimiter = headerLine.split(';').length > headerLine.split(',').length ? ';' : ',';
  const headers = splitCsvLine(headerLine, delimiter).map((h) =>
    h
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_]/g, '_')
  );

  const colIndex = (candidates: string[]): number =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const iSku = colIndex(['sku', 'codigo', 'cod', 'ref']);
  const iCat = colIndex(['categoria', 'category', 'grupo', 'linha']);
  const iName = colIndex(['produto', 'nome', 'descricao', 'product', 'name']);
  const iFormat = colIndex(['formato', 'tamanho', 'medida', 'format']);
  const iPaper = colIndex(['papel', 'material', 'substrato', 'paper']);
  const iFinish = colIndex(['acabamento', 'cobertura', 'finish']);
  const iQty = colIndex(['tiragem', 'quantidade', 'qtd', 'quantity']);
  const iCost = colIndex(['custo', 'preco', 'valor', 'cost', 'price', 'futura']);
  const iDays = colIndex(['prazo', 'dias', 'days']);

  if (iName === -1 || iCost === -1) {
    return {
      items: [],
      errors: [
        'Colunas obrigatórias não encontradas. Inclua ao menos as colunas "produto" e "custo_fornecedor" (ou "valor").',
      ],
    };
  }

  const items: ParsedCsvProduct[] = [];
  const errors: string[] = [];

  for (let rowIdx = 1; rowIdx < lines.length; rowIdx++) {
    const cols = splitCsvLine(lines[rowIdx], delimiter);
    const name = cols[iName] || '';
    const cost = parseBrazilianNumber(cols[iCost] || '');
    if (!name || !Number.isFinite(cost) || cost <= 0) {
      errors.push(`Linha ${rowIdx + 1}: nome ou custo inválido ignorado.`);
      continue;
    }

    const category = (iCat !== -1 && cols[iCat]) || 'Impressos Gerais';
    const qtyRaw = iQty !== -1 ? parseInt((cols[iQty] || '').replace(/\D/g, ''), 10) : 1000;
    const daysRaw = iDays !== -1 ? parseInt((cols[iDays] || '').replace(/\D/g, ''), 10) : 7;
    const sku =
      (iSku !== -1 && cols[iSku]) ||
      `FUT-${category.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X')}-${rowIdx}-${qtyRaw || 100}`;

    items.push({
      sku,
      category,
      name,
      format: (iFormat !== -1 && cols[iFormat]) || 'Padrão',
      paper: (iPaper !== -1 && cols[iPaper]) || 'Couchê 300g',
      finish: (iFinish !== -1 && cols[iFinish]) || 'Corte Reto 4x4',
      quantity: Number.isFinite(qtyRaw) && qtyRaw > 0 ? qtyRaw : 1000,
      supplierCost: Math.round(cost * 100) / 100,
      productionDays: Number.isFinite(daysRaw) && daysRaw > 0 ? daysRaw : 7,
    });
  }

  return { items, errors };
}

export function generateSampleFuturaCsv(): string {
  const header = 'sku;categoria;produto;formato;papel;acabamento;tiragem;custo_fornecedor;prazo_dias';
  const rows = [
    'FUT-CV-300-1000;Cartões de Visita;Cartão de Visita Couchê 300g Verniz Localizado;9x5 cm;Couchê 300g;Laminação Fosca + UV Local 4x4;1000;68,50;7',
    'FUT-CV-300-2000;Cartões de Visita;Cartão de Visita Couchê 300g Hot Stamping;9x5 cm;Couchê 300g;Laminação Fosca + Hot Stamping;2000;132,00;7',
    'FUT-FL-115-2500;Panfletos e Folders;Panfleto Promocional A5 Couchê Brilho 115g;15x21 cm (A5);Couchê Brilho 115g;Impressão 4x4 Corte Reto;2500;149,00;7',
    'FUT-FD-150-1000;Panfletos e Folders;Folder 2 Dobras A4 Couchê 150g;21x29,7 cm (A4);Couchê 150g;2 Dobras Paralelas 4x4;1000;218,00;7',
    'FUT-AD-VIN-500;Adesivos e Rótulos;Adesivo Vinil Brilho Meio-Corte Personalizado;5x5 cm;Vinil Adesivo 120g;Meio-Corte Eletrônico;500;79,00;7',
    'FUT-AD-A4-4FL;Adesivos e Rótulos;Cartela A4 de Adesivos Recorte Especial (Kit 10 fls);21x29,7 cm (A4);Vinil Fosco Premium;Meio-Corte Contorno 4x0;10;42,00;7',
    'FUT-EM-SAC-250;Embalagens e Sacolas;Sacola Papel Offset 180g Personalizada;22x30x10 cm;Offset 180g;Alça Gorgurão + Laminação Fosca;250;390,00;7',
    'FUT-EM-TAG-1000;Embalagens e Sacolas;Tag Roupas e Presentes Couchê 300g com Furo;5x9 cm;Couchê 300g;Furo 4mm + Laminação Fosca 4x4;1000;89,90;7',
  ];
  return [header, ...rows].join('\n');
}
