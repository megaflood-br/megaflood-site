import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'megaflood.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function getTierFromPoints(points: number): 'Bronze' | 'Prata' | 'Ouro' | 'Diamante' {
  if (points >= 3000) return 'Diamante';
  if (points >= 1500) return 'Ouro';
  if (points >= 500) return 'Prata';
  return 'Bronze';
}

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('55') && digits.length >= 12) {
    return digits;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `55${digits}`;
  }
  return digits;
}

export function formatBrazilianPhone(raw: string): string {
  const digits = normalizePhone(raw);
  if (digits.length === 13) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 12) {
    return `+${digits.slice(0, 2)} (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  return raw;
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'customer',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL,
      name TEXT NOT NULL,
      format TEXT NOT NULL,
      paper TEXT NOT NULL,
      finish TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      supplier_cost REAL NOT NULL,
      custom_margin_percent REAL,
      production_days INTEGER NOT NULL DEFAULT 3,
      image_url TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT NOT NULL UNIQUE,
      email TEXT,
      company TEXT,
      neighborhood TEXT,
      notes TEXT,
      loyalty_points INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER,
      client_id INTEGER,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      product_specs TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_cost REAL NOT NULL DEFAULT 0,
      subtotal REAL NOT NULL,
      points_redeemed INTEGER NOT NULL DEFAULT 0,
      loyalty_discount REAL NOT NULL DEFAULT 0,
      total_price REAL NOT NULL,
      points_earned INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'recebido',
      payment_status TEXT NOT NULL DEFAULT 'pendente',
      artwork_note TEXT,
      tracking_code TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      client_id INTEGER,
      status TEXT NOT NULL DEFAULT 'open',
      unread_count INTEGER NOT NULL DEFAULT 0,
      last_message_preview TEXT NOT NULL DEFAULT '',
      last_message_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      direction TEXT NOT NULL,
      body TEXT NOT NULL,
      message_type TEXT NOT NULL DEFAULT 'text',
      delivery_status TEXT NOT NULL DEFAULT 'delivered',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payment_reminders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER,
      client_name TEXT NOT NULL,
      client_phone TEXT NOT NULL,
      order_number TEXT,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      due_date TEXT NOT NULL,
      recurrence TEXT NOT NULL DEFAULT 'mensal',
      status TEXT NOT NULL DEFAULT 'agendado',
      last_sent_at TEXT,
      template_message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS loyalty_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      client_id INTEGER NOT NULL,
      order_id INTEGER,
      type TEXT NOT NULL,
      points INTEGER NOT NULL,
      description TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE CASCADE,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS pickup_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'SP',
      neighborhood TEXT NOT NULL,
      address TEXT NOT NULL,
      hours TEXT NOT NULL DEFAULT 'Seg a Sex: 09h às 18h',
      phone TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS shipping_zones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      max_km REAL,
      fee REAL NOT NULL DEFAULT 0,
      estimated_days INTEGER NOT NULL DEFAULT 7,
      is_free_local INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS whatsapp_otps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      customer_name TEXT,
      expires_at INTEGER NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS digital_quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      quote_number TEXT NOT NULL UNIQUE,
      client_id INTEGER,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT,
      company TEXT,
      service_type TEXT NOT NULL,
      source_path TEXT NOT NULL DEFAULT '/',
      budget_range TEXT NOT NULL DEFAULT 'A definir',
      desired_deadline TEXT NOT NULL DEFAULT 'Flexível',
      has_domain INTEGER NOT NULL DEFAULT 0,
      features_json TEXT NOT NULL DEFAULT '[]',
      project_details TEXT NOT NULL DEFAULT '',
      quoted_price REAL,
      admin_notes TEXT,
      status TEXT NOT NULL DEFAULT 'nova',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (client_id) REFERENCES clients(id) ON DELETE SET NULL
    );
  `);

  // Safe migrations for existing orders table
  const orderCols = (db.prepare(`PRAGMA table_info(orders)`).all() as Array<{ name: string }>).map(
    (c) => c.name
  );
  if (!orderCols.includes('delivery_method')) {
    db.exec(`ALTER TABLE orders ADD COLUMN delivery_method TEXT NOT NULL DEFAULT 'retirada'`);
  }
  if (!orderCols.includes('shipping_zone_id')) {
    db.exec(`ALTER TABLE orders ADD COLUMN shipping_zone_id INTEGER`);
  }
  if (!orderCols.includes('pickup_point_id')) {
    db.exec(`ALTER TABLE orders ADD COLUMN pickup_point_id INTEGER`);
  }
  if (!orderCols.includes('pickup_point_name')) {
    db.exec(`ALTER TABLE orders ADD COLUMN pickup_point_name TEXT`);
  }
  if (!orderCols.includes('shipping_zone_name')) {
    db.exec(`ALTER TABLE orders ADD COLUMN shipping_zone_name TEXT`);
  }
  if (!orderCols.includes('delivery_address')) {
    db.exec(`ALTER TABLE orders ADD COLUMN delivery_address TEXT`);
  }
  if (!orderCols.includes('shipping_fee')) {
    db.exec(`ALTER TABLE orders ADD COLUMN shipping_fee REAL NOT NULL DEFAULT 0`);
  }

  seedInitialData();
}

function seedInitialData(): void {
  const defaultSettings: Record<string, string> = {
    global_margin_percent: '48',
    category_margins: JSON.stringify({
      'Cartões de Visita': 55,
      'Panfletos e Folders': 45,
      'Adesivos e Rótulos': 60,
      'Embalagens e Sacolas': 50,
    }),
    points_per_real: '1',
    point_value_reais: '0.05',
    auto_notify_order_status: 'true',
    auto_notify_payment_reminder: 'true',
    evolution_sandbox_connected: 'false',
    evolution_sandbox_phone: '+55 (11) 98420-3300',
    min_order_value: '50',
    default_delivery_days: '7',
    free_delivery_max_km: '5',
    openai_enabled: 'true',
    openai_model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  };

  const insertSetting = db.prepare(
    `INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`
  );
  for (const [key, value] of Object.entries(defaultSettings)) {
    insertSetting.run(key, value);
  }

  // Seed Pickup Points (Atibaia + outras cidades)
  const pickupCount = (db.prepare(`SELECT COUNT(*) as c FROM pickup_points`).get() as { c: number }).c;
  if (pickupCount === 0) {
    const insertPickup = db.prepare(`
      INSERT INTO pickup_points (name, city, state, neighborhood, address, hours, phone, active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    insertPickup.run(
      'Megaflood Matriz — Centro',
      'Atibaia',
      'SP',
      'Centro',
      'Rua José Lucas, 210 — Centro, Atibaia/SP',
      'Seg a Sex: 09h às 18h · Sáb: 09h às 13h',
      '+55 (11) 98420-3300'
    );
    insertPickup.run(
      'Ponto Parceiro Alvinópolis',
      'Atibaia',
      'SP',
      'Alvinópolis',
      'Av. Santana, 1085 — Alvinópolis, Atibaia/SP',
      'Seg a Sex: 09h às 18h',
      '+55 (11) 98420-3300'
    );
    insertPickup.run(
      'Ponto de Retirada Bragança Paulista',
      'Bragança Paulista',
      'SP',
      'Centro',
      'Rua Cel. João Leme, 540 — Centro, Bragança Paulista/SP',
      'Seg a Sex: 09h às 17h30',
      '+55 (11) 98420-3300'
    );
    insertPickup.run(
      'Ponto de Retirada Mairiporã',
      'Mairiporã',
      'SP',
      'Centro',
      'Av. Tabelião Passarella, 312 — Centro, Mairiporã/SP',
      'Seg a Sex: 09h às 17h30',
      '+55 (11) 98420-3300'
    );
    insertPickup.run(
      'Ponto de Retirada Jarinu',
      'Jarinu',
      'SP',
      'Centro',
      'Rua Independência, 145 — Centro, Jarinu/SP',
      'Seg a Sex: 09h às 17h',
      '+55 (11) 98420-3300'
    );
  }

  // Seed Regional Freight & Motoboy Shipping Zones
  const zoneCount = (db.prepare(`SELECT COUNT(*) as c FROM shipping_zones`).get() as { c: number }).c;
  if (zoneCount === 0) {
    const insertZone = db.prepare(`
      INSERT INTO shipping_zones (name, city, max_km, fee, estimated_days, is_free_local, active)
      VALUES (?, ?, ?, ?, ?, ?, 1)
    `);
    insertZone.run('Atibaia — Bairros Próximos (até 5 km)', 'Atibaia', 5, 0, 7, 1);
    insertZone.run('Atibaia — Motoboy (5 km a 15 km)', 'Atibaia', 15, 18.0, 7, 0);
    insertZone.run('Bom Jesus dos Perdões / Nazaré Paulista (Motoboy)', 'Região Bragantina', 28, 28.0, 7, 0);
    insertZone.run('Bragança Paulista / Jarinu / Mairiporã (Frete Regional)', 'Região Bragantina', 35, 32.0, 7, 0);
    insertZone.run('Demais Cidades de São Paulo (Transportadora / Correios)', 'São Paulo (Outras Cidades)', null, 39.9, 7, 0);
  }

  // Seed Digital Quotes
  const quoteCount = (db.prepare(`SELECT COUNT(*) as c FROM digital_quotes`).get() as { c: number }).c;
  if (quoteCount === 0) {
    const insertQuote = db.prepare(`
      INSERT INTO digital_quotes (
        quote_number, name, phone, email, company, service_type, source_path,
        budget_range, desired_deadline, has_domain, features_json, project_details,
        quoted_price, admin_notes, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertQuote.run(
      'COT-2026-2001',
      'Dr. Henrique Almeida',
      '5511991426456',
      'contato@clinicaalmeida.com.br',
      'Clínica Odontológica Almeida',
      'Criação de Sites em Atibaia',
      '/criacao-de-sites-atibaia.html',
      'R$ 2.500 a R$ 5.000',
      '30 dias',
      1,
      JSON.stringify(['SEO Local Google', 'Botão WhatsApp', 'Agendamento Online', 'Blog / Artigos']),
      'Precisamos renovar o site institucional da clínica com foco em implantes e ortodontia em Atibaia, integrado ao WhatsApp.',
      null,
      null,
      'nova'
    );
    insertQuote.run(
      'COT-2026-2002',
      'Fernanda Siqueira',
      '5511987442190',
      'fernanda@esteticasiqueira.com.br',
      'Studio Siqueira Estética',
      'IA para Empresas em Atibaia',
      '/ia-para-empresas-atibaia.html',
      'R$ 1.500 a R$ 3.000',
      '15 dias',
      1,
      JSON.stringify(['Atendente IA WhatsApp 24h', 'Integração CRM', 'Qualificação de Leads']),
      'Queremos um agente de IA no WhatsApp para responder dúvidas de procedimentos e agendar avaliações automaticamente.',
      2400,
      'Enviar proposta detalhada com implantação + manutenção mensal.',
      'em_analise'
    );
  }

  const productCount = (db.prepare(`SELECT COUNT(*) as c FROM products`).get() as { c: number }).c;
  if (productCount === 0) {
    const imgCards = '/src/assets/images/product_business_cards_1795915262113.jpg';
    const imgFlyers = '/src/assets/images/product_flyers_brochures_1795915260232.jpg';
    const imgStickers = '/src/assets/images/product_vinyl_stickers_1795915261871.jpg';
    const imgPackaging = '/src/assets/images/product_banners_packaging_1795915264388.jpg';

    const seedProducts = [
      {
        sku: 'FUT-CV-300-1000',
        category: 'Cartões de Visita',
        name: 'Cartão de Visita Couchê 300g Verniz Localizado',
        format: '9x5 cm',
        paper: 'Couchê 300g',
        finish: 'Laminação Fosca + UV Local 4x4',
        quantity: 1000,
        supplier_cost: 68.5,
        custom_margin_percent: null,
        production_days: 3,
        image_url: imgCards,
      },
      {
        sku: 'FUT-CV-250-500',
        category: 'Cartões de Visita',
        name: 'Cartão de Visita Couchê 250g UV Total Frente',
        format: '9x5 cm',
        paper: 'Couchê 250g',
        finish: 'UV Total Frente 4x0',
        quantity: 500,
        supplier_cost: 34.9,
        custom_margin_percent: 65,
        production_days: 2,
        image_url: imgCards,
      },
      {
        sku: 'FUT-FL-115-2500',
        category: 'Panfletos e Folders',
        name: 'Panfleto Promocional A5 Couchê Brilho 115g',
        format: '15x21 cm (A5)',
        paper: 'Couchê Brilho 115g',
        finish: 'Impressão 4x4 Corte Reto',
        quantity: 2500,
        supplier_cost: 149.0,
        custom_margin_percent: null,
        production_days: 3,
        image_url: imgFlyers,
      },
      {
        sku: 'FUT-FD-150-1000',
        category: 'Panfletos e Folders',
        name: 'Folder 2 Dobras A4 Couchê 150g',
        format: '21x29,7 cm (A4)',
        paper: 'Couchê 150g',
        finish: '2 Dobras Paralelas 4x4',
        quantity: 1000,
        supplier_cost: 218.0,
        custom_margin_percent: null,
        production_days: 4,
        image_url: imgFlyers,
      },
      {
        sku: 'FUT-AD-VIN-500',
        category: 'Adesivos e Rótulos',
        name: 'Adesivo Vinil Brilho Meio-Corte Personalizado',
        format: '5x5 cm',
        paper: 'Vinil Adesivo 120g',
        finish: 'Meio-Corte Eletrônico à Prova d\'Água',
        quantity: 500,
        supplier_cost: 79.0,
        custom_margin_percent: null,
        production_days: 2,
        image_url: imgStickers,
      },
      {
        sku: 'FUT-AD-A4-4FL',
        category: 'Adesivos e Rótulos',
        name: 'Cartela A4 de Adesivos Recorte Especial (Kit 10 fls)',
        format: '21x29,7 cm (A4)',
        paper: 'Vinil Fosco Premium',
        finish: 'Meio-Corte Contorno 4x0',
        quantity: 10,
        supplier_cost: 42.0,
        custom_margin_percent: 70,
        production_days: 1,
        image_url: imgStickers,
      },
      {
        sku: 'FUT-EM-SAC-250',
        category: 'Embalagens e Sacolas',
        name: 'Sacola Papel Kraft / Offset 180g Personalizada',
        format: '22x30x10 cm',
        paper: 'Offset 180g',
        finish: 'Alça Gorgurão + Laminação Fosca',
        quantity: 250,
        supplier_cost: 390.0,
        custom_margin_percent: null,
        production_days: 6,
        image_url: imgPackaging,
      },
      {
        sku: 'FUT-EM-CX-100',
        category: 'Embalagens e Sacolas',
        name: 'Caixa Embalagem Delivery / E-commerce Duplex 300g',
        format: '20x15x8 cm',
        paper: 'Cartão Duplex 300g',
        finish: 'Corte e Vinco Especial + Verniz',
        quantity: 100,
        supplier_cost: 245.0,
        custom_margin_percent: 52,
        production_days: 5,
        image_url: imgPackaging,
      },
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (sku, category, name, format, paper, finish, quantity, supplier_cost, custom_margin_percent, production_days, image_url)
      VALUES (@sku, @category, @name, @format, @paper, @finish, @quantity, @supplier_cost, @custom_margin_percent, @production_days, @image_url)
    `);
    for (const p of seedProducts) {
      insertProduct.run(p);
    }
  }

  // Ensure every legacy SEO print page (Banners, Windbanner, Pastas, Blocos, Tags) has live catalog items
  const seoExtraProducts = [
    {
      sku: 'FUT-BN-440-80X120',
      category: 'Banners e Windbanners',
      name: 'Banner em Lona 440g Brilho com Bastão e Corda',
      format: '80x120 cm',
      paper: 'Lona Frontlight 440g',
      finish: 'Bastão, Ponteira e Corda (ou Ilhós)',
      quantity: 1,
      supplier_cost: 62.0,
      custom_margin_percent: 55,
      production_days: 2,
      image_url: '/src/assets/images/product_banners_packaging_1795915264388.jpg',
    },
    {
      sku: 'FUT-WB-DUPLA-250',
      category: 'Banners e Windbanners',
      name: 'Windbanner Faca Completo Dupla Face (Haste + Base)',
      format: '70x250 cm',
      paper: 'Tecido Poliéster Sublimado',
      finish: 'Impressão Dupla Face + Haste + Base',
      quantity: 1,
      supplier_cost: 198.0,
      custom_margin_percent: 50,
      production_days: 4,
      image_url: '/src/assets/images/product_banners_packaging_1795915264388.jpg',
    },
    {
      sku: 'FUT-PS-300-250',
      category: 'Papelaria Corporativa',
      name: 'Pasta Corporativa com Bolsa Triplex 300g',
      format: '22x31 cm (Fechada)',
      paper: 'Cartão Triplex 300g',
      finish: 'Bolsa Colada + Laminação Fosca 4x0',
      quantity: 250,
      supplier_cost: 420.0,
      custom_margin_percent: 48,
      production_days: 5,
      image_url: '/src/assets/images/product_banners_packaging_1795915264388.jpg',
    },
    {
      sku: 'FUT-BL-90G-10UN',
      category: 'Papelaria Corporativa',
      name: 'Bloco de Anotações / Receituário A5 Offset 90g (10 blocos)',
      format: '15x21 cm (A5)',
      paper: 'Offset 90g (100 folhas/bloco)',
      finish: 'Colado na Cabeça + Base Cartão',
      quantity: 10,
      supplier_cost: 112.0,
      custom_margin_percent: 55,
      production_days: 3,
      image_url: '/src/assets/images/product_flyers_brochures_1795915260232.jpg',
    },
    {
      sku: 'FUT-TG-300-1000',
      category: 'Embalagens e Sacolas',
      name: 'Tag Personalizada para Roupas e Presentes com Furo 4mm',
      format: '5x9 cm',
      paper: 'Couchê 300g',
      finish: 'Furo 4mm + Laminação Fosca 4x4',
      quantity: 1000,
      supplier_cost: 89.9,
      custom_margin_percent: 60,
      production_days: 3,
      image_url: '/src/assets/images/product_banners_packaging_1795915264388.jpg',
    },
  ];

  const insertExtraProduct = db.prepare(`
    INSERT OR IGNORE INTO products (sku, category, name, format, paper, finish, quantity, supplier_cost, custom_margin_percent, production_days, image_url)
    VALUES (@sku, @category, @name, @format, @paper, @finish, @quantity, @supplier_cost, @custom_margin_percent, @production_days, @image_url)
  `);
  for (const ep of seoExtraProducts) {
    insertExtraProduct.run(ep);
  }

  const clientCount = (db.prepare(`SELECT COUNT(*) as c FROM clients`).get() as { c: number }).c;
  if (clientCount === 0) {
    const insertClient = db.prepare(`
      INSERT INTO clients (name, phone, email, company, neighborhood, notes, loyalty_points)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const c1 = insertClient.run(
      'Mariana Costa',
      '5511996495847',
      'mariana@ateliercosta.com.br',
      'Atelier Costa Cosméticos',
      'Pinheiros',
      'Prefere laminação fosca em rótulos e envio por motoboy.',
      1680
    ).lastInsertRowid as number;

    const c2 = insertClient.run(
      'Rafael Mendes',
      '5511952909253',
      'rafael@sabormarmitex.com.br',
      'Sabor Marmitex Express',
      'Moema',
      'Pedido recorrente todo dia 10: panfletos A5 e lacres adesivos.',
      840
    ).lastInsertRowid as number;

    const c3 = insertClient.run(
      'Camila Duarte',
      '5511994601552',
      'camila@duarteeventos.com.br',
      'Duarte Eventos & Copos',
      'Vila Mariana',
      'Sempre solicita prova de cor antes de fechar tiragem.',
      420
    ).lastInsertRowid as number;

    const c4 = insertClient.run(
      'Carlos Eduardo',
      '5511982651601',
      'carlos.designer@live.com',
      'Estúdio Visual CE',
      'Santana',
      'Agência parceira com volume mensal recorrente.',
      3250
    ).lastInsertRowid as number;

    // Seed Orders
    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_number, client_id, customer_name, customer_phone, customer_email,
        product_id, product_name, product_specs, quantity, unit_cost, subtotal,
        points_redeemed, loyalty_discount, total_price, points_earned,
        status, payment_status, artwork_note, tracking_code, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))
    `);

    const o1 = insertOrder.run(
      'MF-2026-1042', c1, 'Mariana Costa', '5511996495847', 'mariana@ateliercosta.com.br',
      5, 'Adesivo Vinil Brilho Meio-Corte Personalizado', '5x5 cm · Vinil 120g · Meio-Corte', 500,
      79.0, 126.4, 0, 0, 126.4, 190,
      'producao', 'pago', 'Arquivo PDF/X-1a conferido com sangria 3mm.', null, '-2 days', '-2 hours'
    ).lastInsertRowid as number;

    const o2 = insertOrder.run(
      'MF-2026-1043', c2, 'Rafael Mendes', '5511952909253', 'rafael@sabormarmitex.com.br',
      3, 'Panfleto Promocional A5 Couchê Brilho 115g', '15x21 cm · Couchê 115g · 4x4', 2500,
      149.0, 216.05, 100, 5.0, 211.05, 211,
      'acabamento', 'pago', 'Cardápio atualizado novembro com QR Pix.', null, '-1 days', '-40 minutes'
    ).lastInsertRowid as number;

    const o3 = insertOrder.run(
      'MF-2026-1044', c3, 'Camila Duarte', '5511994601552', 'camila@duarteeventos.com.br',
      1, 'Cartão de Visita Couchê 300g Verniz Localizado', '9x5 cm · Couchê 300g · Laminação Fosca + UV Local', 1000,
      68.5, 106.18, 0, 0, 106.18, 106,
      'arte_analise', 'pendente', 'Aguardando confirmação da máscara de verniz no logotipo.', null, '-5 hours', '-1 hour'
    ).lastInsertRowid as number;

    const o4 = insertOrder.run(
      'MF-2026-1045', c4, 'Carlos Eduardo', '5511982651601', 'carlos.designer@live.com',
      7, 'Sacola Papel Kraft / Offset 180g Personalizada', '22x30x10 cm · Offset 180g · Alça Gorgurão', 250,
      390.0, 585.0, 200, 10.0, 575.0, 1150,
      'enviado', 'pago', 'Lote conferido e embalado em 2 caixas reforçadas.', 'BR849201945MF', '-4 days', '-3 hours'
    ).lastInsertRowid as number;

    // Seed Loyalty Transactions
    const insertTx = db.prepare(`
      INSERT INTO loyalty_transactions (client_id, order_id, type, points, description, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now', ?))
    `);
    insertTx.run(c1, o1, 'earn', 190, 'Pedido MF-2026-1042 (Multiplicador Ouro 1.5x)', '-2 days');
    insertTx.run(c2, o2, 'redeem', -100, 'Resgate de desconto no pedido MF-2026-1043', '-1 days');
    insertTx.run(c2, o2, 'earn', 211, 'Pontos acumulados no pedido MF-2026-1043', '-1 days');
    insertTx.run(c4, o4, 'earn', 1150, 'Pedido MF-2026-1045 (Multiplicador Diamante 2x)', '-4 days');
    insertTx.run(c3, o3, 'bonus', 120, 'Bônus de boas-vindas Clube Megaflood', '-10 days');

    // Seed Conversations & Messages (matching the attached CRM screenshot experience)
    const insertConv = db.prepare(`
      INSERT INTO conversations (phone, display_name, client_id, status, unread_count, last_message_preview, last_message_at)
      VALUES (?, ?, ?, ?, ?, ?, datetime('now', ?))
    `);
    const insertMsg = db.prepare(`
      INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status, created_at)
      VALUES (?, ?, ?, ?, ?, datetime('now', ?))
    `);

    // Unregistered lead (exact inspiration from the user's screenshot!)
    const convLead = insertConv.run(
      '5511973665116', '+55 (11) 97366-5116', null, 'open', 2,
      'Eu preciso de 4 folhas A4 com adesivos, vocês fazem pra hoje?', '-8 minutes'
    ).lastInsertRowid as number;
    insertMsg.run(convLead, 'inbound', 'Olá, tudo bem?', 'text', 'read', '-10 minutes');
    insertMsg.run(convLead, 'inbound', 'Eu preciso de 4 folhas A4 com adesivos, vocês fazem pra hoje?', 'text', 'delivered', '-8 minutes');

    const conv2 = insertConv.run(
      '5511952909253', 'Rafael Mendes', c2, 'open', 1,
      'Pode incluir também os adesivos para marmitex no pacote mensal?', '-32 minutes'
    ).lastInsertRowid as number;
    insertMsg.run(conv2, 'outbound', 'Olá Rafael! Seu pedido MF-2026-1043 avançou para Acabamento. Assim que finalizar o corte te aviso por aqui.', 'order_update', 'read', '-45 minutes');
    insertMsg.run(conv2, 'inbound', 'Pode incluir também os adesivos para marmitex no pacote mensal?', 'text', 'delivered', '-32 minutes');

    const conv3 = insertConv.run(
      '5511994601552', 'Camila Duarte', c3, 'open', 1,
      'Tenho os copos e gostaria de gravar junto com os cartões de visita.', '-1 hour'
    ).lastInsertRowid as number;
    insertMsg.run(conv3, 'inbound', 'Tenho os copos e gostaria de gravar junto com os cartões de visita.', 'text', 'delivered', '-1 hour');

    const conv4 = insertConv.run(
      '5511996495847', 'Mariana Costa', c1, 'open', 0,
      'Confirmado! Muito obrigada pelo acompanhamento em tempo real.', '-3 hours'
    ).lastInsertRowid as number;
    insertMsg.run(conv4, 'outbound', 'Olá Mariana! Seu pedido MF-2026-1042 entrou em Produção na gráfica. Previsão de conclusão: 2 dias úteis.', 'order_update', 'read', '-4 hours');
    insertMsg.run(conv4, 'inbound', 'Confirmado! Muito obrigada pelo acompanhamento em tempo real.', 'text', 'read', '-3 hours');

    const conv5 = insertConv.run(
      '5511982651601', 'Carlos Eduardo', c4, 'resolved', 0,
      'Perfeito, acabei de receber o código de rastreio e os pontos!', '-5 hours'
    ).lastInsertRowid as number;
    insertMsg.run(conv5, 'outbound', 'Olá Carlos! Seu pedido MF-2026-1045 foi Enviado (Rastreio: BR849201945MF). Você acumulou +1.150 pts no Clube Megaflood!', 'order_update', 'read', '-6 hours');
    insertMsg.run(conv5, 'inbound', 'Perfeito, acabei de receber o código de rastreio e os pontos!', 'text', 'read', '-5 hours');

    // Seed Recurring Payment Reminders
    const insertReminder = db.prepare(`
      INSERT INTO payment_reminders (
        client_id, client_name, client_phone, order_number, description,
        amount, due_date, recurrence, status, last_sent_at, template_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertReminder.run(
      c2, 'Rafael Mendes', '5511952909253', 'MF-2026-1043',
      'Plano Mensal — 2.500 Panfletos A5 + Lacres',
      249.9, '2026-11-30', 'mensal', 'agendado', null,
      'Olá Rafael! Passando para lembrar do vencimento da sua mensalidade Megaflood ({descricao}) no valor de R$ 249,90 em 30/11. Responda PIX para receber o copia e cola!'
    );

    insertReminder.run(
      c3, 'Camila Duarte', '5511994601552', 'MF-2026-1044',
      'Entrada 50% — Cartões 300g UV Localizado',
      106.18, '2026-11-27', 'unico', 'atrasado', null,
      'Olá Camila! Identificamos uma pendência referente ao pedido MF-2026-1044 (R$ 106,18). Envie o comprovante por aqui para liberarmos a impressão imediatamente.'
    );

    insertReminder.run(
      c4, 'Carlos Eduardo', '5511982651601', 'MF-2026-1045',
      'Fatura Corporativa Mensal — Estúdio Visual CE',
      1180.0, '2026-12-05', 'mensal', 'agendado', null,
      'Olá Carlos! Sua fatura mensal de agência parceira Megaflood (R$ 1.180,00) vence em 05/12. Lembre-se que você já possui 3.250 pontos Diamante para abater em novos pedidos!'
    );

    insertReminder.run(
      c1, 'Mariana Costa', '5511996495847', 'MF-2026-1042',
      'Reposição Quinzenal — Rótulos Vinil 5x5 cm',
      126.4, '2026-11-25', 'quinzenal', 'pago', "2026-11-24 14:20:00",
      'Olá Mariana! Lembrete da reposição quinzenal de rótulos Atelier Costa (R$ 126,40).'
    );
  }
}
