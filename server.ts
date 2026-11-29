import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  buildSitemapXml,
  buildStructuredDataGraph,
  getSeoPageForPath,
  SEO_PAGE_MAP,
  SITE_NAME,
  SITE_ORIGIN,
} from './src/data/seoPages.ts';
import {
  db,
  formatBrazilianPhone,
  getTierFromPoints,
  initDatabase,
  normalizePhone,
} from './server/db.ts';
import {
  buildAuthUser,
  DESIGNATED_ADMIN_EMAIL,
  extractBearerUser,
  getAdminUserRecord,
  hashPassword,
  isDesignatedAdminEmail,
  isEnvAdminConfigured,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
} from './server/auth.ts';
import {
  computeProductPricing,
  generateSampleFuturaCsv,
  getPricingSettings,
  parseFuturaCsv,
  pickImageForCategory,
} from './server/csvPricing.ts';
import {
  confirmSandboxPairing,
  dispatchWhatsAppMessage,
  generateEvolutionQrCode,
  getEvolutionStatus,
} from './server/evolution.ts';
import {
  getActivePickupPoints,
  getActiveShippingZones,
  getOpenAiAgentStatus,
  processIncomingWhatsAppWithAI,
} from './server/openaiAgent.ts';
import type { ClientCRM, DeliveryMethod, DigitalQuote, OrderStatus } from './src/types.ts';

initDatabase();

const app = express();
app.use(express.json({ limit: '5mb' }));

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  recebido: 'Pedido Recebido',
  arte_analise: 'Arte em Análise',
  producao: 'Em Produção na Gráfica',
  acabamento: 'Em Acabamento e Conferência',
  enviado: 'Enviado / Pronto para Retirada',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

const VALID_ORDER_STATUSES = new Set<OrderStatus>([
  'recebido',
  'arte_analise',
  'producao',
  'acabamento',
  'enviado',
  'entregue',
  'cancelado',
]);

function getTierMultiplier(points: number): number {
  if (points >= 3000) return 2.0;
  if (points >= 1500) return 1.5;
  if (points >= 500) return 1.25;
  return 1.0;
}

function hydrateClient(row: any): ClientCRM {
  const stats = db
    .prepare(
      `SELECT COUNT(*) as total_orders, COALESCE(SUM(total_price), 0) as total_spent FROM orders WHERE client_id = ? AND status != 'cancelado'`
    )
    .get(row.id) as { total_orders: number; total_spent: number };

  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    email: row.email,
    company: row.company,
    neighborhood: row.neighborhood,
    notes: row.notes,
    loyaltyPoints: Number(row.loyalty_points || 0),
    loyaltyTier: getTierFromPoints(Number(row.loyalty_points || 0)),
    totalOrders: Number(stats?.total_orders || 0),
    totalSpent: Math.round(Number(stats?.total_spent || 0) * 100) / 100,
    createdAt: row.created_at,
  };
}

function hydrateOrder(row: any) {
  return {
    id: row.id,
    orderNumber: row.order_number,
    clientId: row.client_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerEmail: row.customer_email,
    productId: row.product_id,
    productName: row.product_name,
    productSpecs: row.product_specs,
    quantity: Number(row.quantity),
    unitCost: Number(row.unit_cost),
    subtotal: Number(row.subtotal),
    pointsRedeemed: Number(row.points_redeemed || 0),
    loyaltyDiscount: Number(row.loyalty_discount || 0),
    shippingFee: Number(row.shipping_fee || 0),
    deliveryMethod: (row.delivery_method || 'retirada') as DeliveryMethod,
    pickupPointName: row.pickup_point_name || null,
    shippingZoneName: row.shipping_zone_name || null,
    deliveryAddress: row.delivery_address || null,
    totalPrice: Number(row.total_price),
    pointsEarned: Number(row.points_earned || 0),
    status: row.status as OrderStatus,
    paymentStatus: row.payment_status,
    artworkNote: row.artwork_note,
    trackingCode: row.tracking_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function hydrateDigitalQuote(row: any): DigitalQuote {
  let features: string[] = [];
  try {
    const parsed = JSON.parse(row.features_json || '[]');
    if (Array.isArray(parsed)) features = parsed.map(String);
  } catch {
    features = [];
  }
  return {
    id: row.id,
    quoteNumber: row.quote_number,
    clientId: row.client_id,
    name: row.name,
    phone: row.phone,
    email: row.email || null,
    company: row.company || null,
    serviceType: row.service_type,
    sourcePath: row.source_path,
    budgetRange: row.budget_range,
    desiredDeadline: row.desired_deadline,
    hasDomain: Boolean(row.has_domain),
    features,
    projectDetails: row.project_details,
    quotedPrice: row.quoted_price !== null && row.quoted_price !== undefined ? Number(row.quoted_price) : null,
    adminNotes: row.admin_notes || null,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureConversationAndSend(
  rawPhone: string,
  displayName: string,
  clientId: number | null,
  body: string,
  messageType: 'text' | 'order_update' | 'payment_reminder' | 'loyalty' | 'ai_reply' | 'otp'
) {
  const phone = normalizePhone(rawPhone);
  let conv = db.prepare(`SELECT * FROM conversations WHERE phone = ?`).get(phone) as any;

  if (!conv) {
    const inserted = db
      .prepare(
        `INSERT INTO conversations (phone, display_name, client_id, status, unread_count, last_message_preview, last_message_at)
         VALUES (?, ?, ?, 'open', 0, ?, datetime('now'))`
      )
      .run(phone, displayName || formatBrazilianPhone(phone), clientId, body.slice(0, 120));
    conv = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(inserted.lastInsertRowid);
  } else {
    db.prepare(
      `UPDATE conversations
       SET client_id = COALESCE(client_id, ?),
           display_name = CASE WHEN ? != '' THEN ? ELSE display_name END,
           last_message_preview = ?,
           last_message_at = datetime('now')
       WHERE id = ?`
    ).run(clientId, displayName, displayName, body.slice(0, 120), conv.id);
  }

  const dispatch = await dispatchWhatsAppMessage(phone, body);
  const msgResult = db
    .prepare(
      `INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status)
       VALUES (?, 'outbound', ?, ?, ?)`
    )
    .run(conv.id, body, messageType, dispatch.status);

  return {
    conversationId: conv.id,
    messageId: msgResult.lastInsertRowid,
    deliveredVia: dispatch.deliveredVia,
  };
}

// =========================
// AUTH ROUTES
// =========================

app.get('/api/auth/state', (req, res) => {
  const envAdmin = isEnvAdminConfigured();
  const dbAdmin = getAdminUserRecord();
  const user = extractBearerUser(req);
  res.json({
    adminConfigured: envAdmin || Boolean(dbAdmin),
    usesEnvAdminPassword: envAdmin,
    user,
  });
});

app.post('/api/auth/bootstrap-admin', (req, res) => {
  if (isEnvAdminConfigured()) {
    res.status(409).json({ error: 'A senha administrativa já está configurada via variável de ambiente.' });
    return;
  }
  const existingAdmin = getAdminUserRecord();
  if (existingAdmin) {
    res.status(409).json({ error: 'O administrador principal já foi configurado.' });
    return;
  }

  const name = String(req.body?.name || 'Administrador Megaflood').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!isDesignatedAdminEmail(email)) {
    res.status(403).json({ error: 'Apenas o e-mail administrativo autorizado pode ativar o painel.' });
    return;
  }

  if (name.length < 2 || !email.includes('@') || password.length < 6) {
    res.status(400).json({ error: 'Informe um e-mail válido e uma senha com pelo menos 6 caracteres.' });
    return;
  }

  try {
    const passwordHash = hashPassword(password);
    const existingEmail = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email) as { id: number } | undefined;
    let userId: number;

    if (existingEmail) {
      db.prepare(`UPDATE users SET role = 'admin', password_hash = ? WHERE id = ?`).run(
        passwordHash,
        existingEmail.id
      );
      userId = existingEmail.id;
    } else {
      const inserted = db
        .prepare(`INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'admin')`)
        .run(name, email, null, passwordHash);
      userId = Number(inserted.lastInsertRowid);
    }

    const token = signSessionToken({ userId, email, role: 'admin' });
    const user = buildAuthUser(userId);
    res.status(201).json({ token, user });
  } catch (error) {
    console.error('Bootstrap admin failed:', error);
    res.status(500).json({ error: 'Não foi possível concluir a configuração do administrador.' });
  }
});

app.post('/api/auth/register', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = normalizePhone(String(req.body?.phone || ''));
  const password = String(req.body?.password || '');

  if (name.length < 2 || !email.includes('@') || phone.length < 10 || password.length < 6) {
    res.status(400).json({ error: 'Preencha nome, e-mail válido, WhatsApp com DDD e senha (mín. 6 caracteres).' });
    return;
  }

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existing) {
    res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail. Use a aba Entrar.' });
    return;
  }

  const isDesignatedAdmin = isDesignatedAdminEmail(email);
  if (isDesignatedAdmin && isEnvAdminConfigured()) {
    res.status(409).json({ error: 'Esta conta administrativa já está ativa. Faça login na aba Entrar.' });
    return;
  }

  try {
    const assignedRole: 'admin' | 'customer' =
      isDesignatedAdmin && !getAdminUserRecord() ? 'admin' : 'customer';

    const passwordHash = hashPassword(password);
    const inserted = db
      .prepare(`INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)`)
      .run(name, email, phone, passwordHash, assignedRole);
    const userId = Number(inserted.lastInsertRowid);

    // Link or create CRM client with 50 welcome points
    const existingClient = db
      .prepare(`SELECT id FROM clients WHERE phone = ? OR email = ? LIMIT 1`)
      .get(phone, email) as { id: number } | undefined;

    if (!existingClient) {
      const clientRes = db
        .prepare(`INSERT INTO clients (name, phone, email, loyalty_points) VALUES (?, ?, ?, 50)`)
        .run(name, phone, email);
      db.prepare(
        `INSERT INTO loyalty_transactions (client_id, type, points, description) VALUES (?, 'bonus', 50, 'Bônus de cadastro Clube Megaflood')`
      ).run(clientRes.lastInsertRowid);
    }

    const token = signSessionToken({ userId, email, role: assignedRole });
    const user = buildAuthUser(userId);
    res.status(201).json({ token, user });
  } catch (error) {
    console.error('Customer register failed:', error);
    res.status(500).json({ error: 'Erro ao criar sua conta. Tente novamente.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email.includes('@')) {
    res.status(400).json({ error: 'Informe um e-mail válido.' });
    return;
  }

  if (!password) {
    res.status(400).json({ error: 'Informe sua senha para entrar.' });
    return;
  }

  // Automatic admin recognition by designated admin email
  if (isDesignatedAdminEmail(email)) {
    // 1) If ADMIN_PASSWORD env var is set, it always governs admin login
    if (isEnvAdminConfigured()) {
      const envPass = process.env.ADMIN_PASSWORD!.trim();
      const passBuf = Buffer.from(password);
      const envBuf = Buffer.from(envPass);
      const match =
        passBuf.length === envBuf.length && crypto.timingSafeEqual(passBuf, envBuf);

      if (!match) {
        res.status(401).json({ error: 'E-mail ou senha incorretos.' });
        return;
      }

      let adminRow = db
        .prepare(`SELECT id, name, email, phone, password_hash, role FROM users WHERE email = ?`)
        .get(DESIGNATED_ADMIN_EMAIL) as any;

      if (!adminRow) {
        const inserted = db
          .prepare(`INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')`)
          .run('Carlos — Admin Megaflood', DESIGNATED_ADMIN_EMAIL, hashPassword(envPass));
        adminRow = db
          .prepare(`SELECT id, name, email, phone, password_hash, role FROM users WHERE id = ?`)
          .get(inserted.lastInsertRowid);
      } else if (adminRow.role !== 'admin') {
        db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).run(adminRow.id);
      }

      const token = signSessionToken({ userId: adminRow.id, email: adminRow.email, role: 'admin' });
      res.json({ token, user: buildAuthUser(adminRow.id) });
      return;
    }

    // 2) No ADMIN_PASSWORD env var: check SQLite admin record for this email
    const existingAdminRow = db
      .prepare(`SELECT id, name, email, phone, password_hash, role FROM users WHERE email = ?`)
      .get(email) as
      | { id: number; name: string; email: string; phone: string | null; password_hash: string; role: 'admin' | 'customer' }
      | undefined;

    if (!existingAdminRow) {
      // First-run prompt inside the unified Entrar modal to claim and hash the admin password once
      res.status(409).json({
        code: 'ADMIN_SETUP_REQUIRED',
        error: 'Primeiro acesso identificado! Confirme sua senha abaixo para ativar seu painel administrativo.',
      });
      return;
    }

    if (!verifyPassword(password, existingAdminRow.password_hash)) {
      res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      return;
    }

    if (existingAdminRow.role !== 'admin') {
      db.prepare(`UPDATE users SET role = 'admin' WHERE id = ?`).run(existingAdminRow.id);
    }

    const token = signSessionToken({
      userId: existingAdminRow.id,
      email: existingAdminRow.email,
      role: 'admin',
    });
    res.json({ token, user: buildAuthUser(existingAdminRow.id) });
    return;
  }

  // Standard customer / registered user login
  const userRow = db
    .prepare(`SELECT id, name, email, phone, password_hash, role FROM users WHERE email = ?`)
    .get(email) as
    | { id: number; name: string; email: string; phone: string | null; password_hash: string; role: 'admin' | 'customer' }
    | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'E-mail ou senha incorretos.' });
    return;
  }

  const token = signSessionToken({ userId: userRow.id, email: userRow.email, role: userRow.role });
  res.json({ token, user: buildAuthUser(userRow.id) });
});

// Passwordless WhatsApp OTP Login (No Email Required for Customers)
app.post('/api/auth/whatsapp/request-code', async (req, res) => {
  const rawPhone = String(req.body?.phone || '').trim();
  const customerName = String(req.body?.name || '').trim();
  const phone = normalizePhone(rawPhone);

  if (phone.length < 10 || phone.length > 15) {
    res.status(400).json({ error: 'Informe seu WhatsApp com DDD (ex: 11 99999-9999).' });
    return;
  }

  // Basic rate-limit: max 5 codes in last 10 minutes per phone
  const recentCount = (
    db
      .prepare(`SELECT COUNT(*) as c FROM whatsapp_otps WHERE phone = ? AND expires_at > ?`)
      .get(phone, Date.now()) as { c: number }
  ).c;
  if (recentCount >= 5) {
    res.status(429).json({ error: 'Muitas solicitações recentes. Aguarde alguns minutos e tente novamente.' });
    return;
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const codeHash = hashPassword(code);
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes

  // Invalidate previous active OTPs for this phone
  db.prepare(`UPDATE whatsapp_otps SET used = 1 WHERE phone = ? AND used = 0`).run(phone);
  db.prepare(
    `INSERT INTO whatsapp_otps (phone, code_hash, customer_name, expires_at) VALUES (?, ?, ?, ?)`
  ).run(phone, codeHash, customerName || null, expiresAt);

  const existingClient = db.prepare(`SELECT id, name FROM clients WHERE phone = ? LIMIT 1`).get(phone) as
    | { id: number; name: string }
    | undefined;
  const displayName = customerName || existingClient?.name || formatBrazilianPhone(phone);

  const otpMessage = `Megaflood: seu código de acesso único é *${code}*. Ele vale por 10 minutos. Não compartilhe este código.`;
  const sent = await ensureConversationAndSend(
    phone,
    displayName,
    existingClient?.id ?? null,
    otpMessage,
    'otp'
  );

  // Only expose sandbox preview code when Evolution live API is NOT configured so preview users can complete login
  res.json({
    ok: true,
    expiresInSeconds: 600,
    formattedPhone: formatBrazilianPhone(phone),
    deliveredVia: sent.deliveredVia,
    ...(sent.deliveredVia === 'evolution_sandbox' ? { sandboxCode: code } : {}),
  });
});

app.post('/api/auth/whatsapp/verify-code', (req, res) => {
  const rawPhone = String(req.body?.phone || '').trim();
  const code = String(req.body?.code || '').replace(/\D/g, '').trim();
  const providedName = String(req.body?.name || '').trim();
  const phone = normalizePhone(rawPhone);

  if (phone.length < 10 || code.length !== 6) {
    res.status(400).json({ error: 'Informe seu WhatsApp e o código de 6 dígitos recebido.' });
    return;
  }

  const otpRow = db
    .prepare(
      `SELECT * FROM whatsapp_otps WHERE phone = ? AND used = 0 ORDER BY id DESC LIMIT 1`
    )
    .get(phone) as any;

  if (!otpRow) {
    res.status(401).json({ error: 'Código inválido ou já utilizado. Solicite um novo código.' });
    return;
  }

  if (Date.now() > Number(otpRow.expires_at)) {
    db.prepare(`UPDATE whatsapp_otps SET used = 1 WHERE id = ?`).run(otpRow.id);
    res.status(401).json({ error: 'Este código expirou. Clique em reenviar para receber outro no WhatsApp.' });
    return;
  }

  if (Number(otpRow.attempts || 0) >= 5) {
    db.prepare(`UPDATE whatsapp_otps SET used = 1 WHERE id = ?`).run(otpRow.id);
    res.status(429).json({ error: 'Limite de tentativas excedido. Solicite um novo código.' });
    return;
  }

  if (!verifyPassword(code, otpRow.code_hash)) {
    db.prepare(`UPDATE whatsapp_otps SET attempts = attempts + 1 WHERE id = ?`).run(otpRow.id);
    res.status(401).json({ error: 'Código incorreto. Confira a mensagem recebida no seu WhatsApp.' });
    return;
  }

  db.prepare(`UPDATE whatsapp_otps SET used = 1 WHERE id = ?`).run(otpRow.id);

  // Find or create customer user (no email required)
  let client = db.prepare(`SELECT * FROM clients WHERE phone = ? LIMIT 1`).get(phone) as any;
  const resolvedName =
    providedName || otpRow.customer_name || client?.name || `Cliente ${formatBrazilianPhone(phone).slice(-4)}`;

  if (!client) {
    const insClient = db
      .prepare(`INSERT INTO clients (name, phone, loyalty_points) VALUES (?, ?, 50)`)
      .run(resolvedName, phone);
    client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(insClient.lastInsertRowid);
    db.prepare(
      `INSERT INTO loyalty_transactions (client_id, type, points, description) VALUES (?, 'bonus', 50, 'Bônus de boas-vindas Clube Megaflood (Acesso WhatsApp)')`
    ).run(client.id);
  }

  const syntheticEmail = `wa.${phone}@whatsapp.megaflood.local`;
  let userRow = db
    .prepare(`SELECT id, name, email, phone, role FROM users WHERE phone = ? OR email = ? LIMIT 1`)
    .get(phone, syntheticEmail) as any;

  if (!userRow) {
    const randomPassHash = hashPassword(crypto.randomBytes(24).toString('hex'));
    const insUser = db
      .prepare(`INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, 'customer')`)
      .run(resolvedName, syntheticEmail, phone, randomPassHash);
    userRow = db
      .prepare(`SELECT id, name, email, phone, role FROM users WHERE id = ?`)
      .get(insUser.lastInsertRowid);
  } else if (providedName && providedName.length >= 2 && userRow.name.startsWith('Cliente ')) {
    db.prepare(`UPDATE users SET name = ? WHERE id = ?`).run(providedName, userRow.id);
  }

  const token = signSessionToken({ userId: userRow.id, email: userRow.email, role: userRow.role });
  const user = buildAuthUser(userRow.id);
  res.json({ token, user });
});

// =========================
// PUBLIC STOREFRONT & ORDERS
// =========================

app.get('/api/products', (_req, res) => {
  const settings = getPricingSettings();
  const rows = db.prepare(`SELECT * FROM products WHERE active = 1 ORDER BY category, id`).all() as any[];
  const products = rows.map((r) => computeProductPricing(r, settings));
  res.json({
    products,
    loyalty: {
      pointsPerReal: settings.pointsPerReal,
      pointValueReais: settings.pointValueReais,
    },
    storeRules: {
      minOrderValue: settings.minOrderValue,
      defaultDeliveryDays: settings.defaultDeliveryDays,
      freeDeliveryMaxKm: settings.freeDeliveryMaxKm,
    },
    pickupPoints: getActivePickupPoints(),
    shippingZones: getActiveShippingZones(),
  });
});

app.get('/api/orders/track/:orderNumber', (req, res) => {
  const code = String(req.params.orderNumber || '').trim().toUpperCase();
  if (!code || code.length < 4) {
    res.status(400).json({ error: 'Informe um código de pedido válido (ex: MF-2026-1042).' });
    return;
  }

  const row = db
    .prepare(
      `SELECT order_number, customer_name, product_name, product_specs, quantity, shipping_fee,
              delivery_method, pickup_point_name, shipping_zone_name, total_price, points_earned,
              status, payment_status, tracking_code, created_at, updated_at
       FROM orders WHERE UPPER(order_number) = ?`
    )
    .get(code) as any;

  if (!row) {
    res.status(404).json({ error: 'Pedido não encontrado. Verifique o código informado.' });
    return;
  }

  res.json({
    orderNumber: row.order_number,
    customerFirstName: String(row.customer_name).split(' ')[0],
    productName: row.product_name,
    productSpecs: row.product_specs,
    quantity: row.quantity,
    shippingFee: Number(row.shipping_fee || 0),
    deliveryMethod: row.delivery_method || 'retirada',
    pickupPointName: row.pickup_point_name || null,
    shippingZoneName: row.shipping_zone_name || null,
    totalPrice: row.total_price,
    pointsEarned: row.points_earned,
    status: row.status,
    paymentStatus: row.payment_status,
    trackingCode: row.tracking_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  });
});

app.get('/api/my/orders', requireAuth, (req: AuthRequest, res) => {
  const user = req.authUser!;
  const normalizedPhone = user.phone ? normalizePhone(user.phone) : '';
  const safeEmail = user.email ? user.email.toLowerCase() : '';

  const client = db
    .prepare(
      `SELECT * FROM clients WHERE (? != '' AND LOWER(email) = ?) OR (? != '' AND phone = ?) LIMIT 1`
    )
    .get(safeEmail, safeEmail, normalizedPhone, normalizedPhone) as any;

  const orders = db
    .prepare(
      `SELECT * FROM orders
       WHERE user_id = ?
          OR (? IS NOT NULL AND client_id = ?)
          OR (? != '' AND LOWER(customer_email) = ?)
          OR (? != '' AND customer_phone = ?)
       ORDER BY created_at DESC`
    )
    .all(
      user.id,
      client?.id ?? null,
      client?.id ?? null,
      safeEmail,
      safeEmail,
      normalizedPhone,
      normalizedPhone
    ) as any[];

  const transactions = client
    ? (db
        .prepare(
          `SELECT lt.*, o.order_number
           FROM loyalty_transactions lt
           LEFT JOIN orders o ON o.id = lt.order_id
           WHERE lt.client_id = ?
           ORDER BY lt.created_at DESC LIMIT 30`
        )
        .all(client.id) as any[])
    : [];

  res.json({
    orders: orders.map(hydrateOrder),
    loyaltyPoints: client ? Number(client.loyalty_points) : user.loyaltyPoints,
    loyaltyTier: getTierFromPoints(client ? Number(client.loyalty_points) : user.loyaltyPoints),
    transactions: transactions.map((t) => ({
      id: t.id,
      clientId: t.client_id,
      orderId: t.order_id,
      orderNumber: t.order_number,
      type: t.type,
      points: t.points,
      description: t.description,
      createdAt: t.created_at,
    })),
  });
});

app.post('/api/orders', async (req, res) => {
  const authUser = extractBearerUser(req);
  const productId = Number(req.body?.productId);
  const lots = Math.max(1, Math.min(50, Number(req.body?.lots || 1)));
  const customerName = String(req.body?.customerName || authUser?.name || '').trim();
  const rawPhone = String(req.body?.customerPhone || authUser?.phone || '').trim();
  const customerEmail = String(req.body?.customerEmail || authUser?.email || '').trim().toLowerCase() || null;
  const artworkNote = String(req.body?.artworkNote || '').trim() || null;
  const requestedPointsRedeem = Math.max(0, Math.floor(Number(req.body?.pointsToRedeem || 0)));
  const deliveryMethod: DeliveryMethod = req.body?.deliveryMethod === 'entrega' ? 'entrega' : 'retirada';
  const pickupPointIdInput = req.body?.pickupPointId ? Number(req.body.pickupPointId) : null;
  const shippingZoneIdInput = req.body?.shippingZoneId ? Number(req.body.shippingZoneId) : null;
  const deliveryAddress = String(req.body?.deliveryAddress || '').trim() || null;

  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Produto inválido.' });
    return;
  }

  const normalizedPhone = normalizePhone(rawPhone);
  if (customerName.length < 2 || normalizedPhone.length < 10) {
    res.status(400).json({ error: 'Informe seu nome completo e WhatsApp com DDD.' });
    return;
  }

  const rawProduct = db.prepare(`SELECT * FROM products WHERE id = ? AND active = 1`).get(productId) as any;
  if (!rawProduct) {
    res.status(404).json({ error: 'Produto não encontrado no catálogo.' });
    return;
  }

  const settings = getPricingSettings();
  const priced = computeProductPricing(rawProduct, settings);
  const subtotal = Math.round(priced.salePrice * lots * 100) / 100;
  const totalCost = Math.round(priced.supplierCost * lots * 100) / 100;

  if (subtotal < settings.minOrderValue) {
    res.status(400).json({
      error: `O pedido mínimo é de R$ ${settings.minOrderValue.toFixed(2).replace('.', ',')}. Aumente a quantidade de lotes para concluir seu pedido.`,
    });
    return;
  }

  let shippingFee = 0;
  let pickupPointId: number | null = null;
  let pickupPointName: string | null = null;
  let shippingZoneId: number | null = null;
  let shippingZoneName: string | null = null;

  if (deliveryMethod === 'retirada') {
    const activePickups = getActivePickupPoints();
    const chosenPickup =
      (pickupPointIdInput ? activePickups.find((p) => p.id === pickupPointIdInput) : null) ||
      activePickups[0];
    if (chosenPickup) {
      pickupPointId = chosenPickup.id;
      pickupPointName = `${chosenPickup.name} (${chosenPickup.city}/${chosenPickup.state})`;
    }
    shippingFee = 0;
  } else {
    const activeZones = getActiveShippingZones();
    const chosenZone =
      (shippingZoneIdInput ? activeZones.find((z) => z.id === shippingZoneIdInput) : null) ||
      activeZones[0];
    if (!deliveryAddress || deliveryAddress.length < 5) {
      res.status(400).json({ error: 'Informe o endereço completo com bairro para a entrega.' });
      return;
    }
    if (chosenZone) {
      shippingZoneId = chosenZone.id;
      shippingZoneName = chosenZone.name;
      shippingFee = Number(chosenZone.fee || 0);
    }
  }

  // Find or create CRM client
  let client = db
    .prepare(`SELECT * FROM clients WHERE phone = ? OR (? IS NOT NULL AND LOWER(email) = ?) LIMIT 1`)
    .get(normalizedPhone, customerEmail, customerEmail) as any;

  if (!client) {
    const ins = db
      .prepare(`INSERT INTO clients (name, phone, email, loyalty_points) VALUES (?, ?, ?, 0)`)
      .run(customerName, normalizedPhone, customerEmail);
    client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(ins.lastInsertRowid);
  }

  // Loyalty redemption (only when authenticated and client has enough points)
  let pointsRedeemed = 0;
  let loyaltyDiscount = 0;
  if (authUser && requestedPointsRedeem > 0 && client) {
    const maxAffordablePoints = Math.floor((subtotal * 0.5) / settings.pointValueReais); // up to 50% discount
    pointsRedeemed = Math.min(requestedPointsRedeem, Number(client.loyalty_points || 0), maxAffordablePoints);
    loyaltyDiscount = Math.round(pointsRedeemed * settings.pointValueReais * 100) / 100;
  }

  const totalPrice = Math.max(0, Math.round((subtotal - loyaltyDiscount + shippingFee) * 100) / 100);
  const multiplier = getTierMultiplier(Number(client?.loyalty_points || 0));
  const pointsEarned = Math.round(Math.max(0, subtotal - loyaltyDiscount) * settings.pointsPerReal * multiplier);

  const countRow = db.prepare(`SELECT COUNT(*) as c FROM orders`).get() as { c: number };
  const orderNumber = `MF-2026-${1042 + countRow.c + 1}`;
  const productSpecs = `${priced.format} · ${priced.paper} · ${priced.finish}`;

  const orderRes = db
    .prepare(
      `INSERT INTO orders (
        order_number, user_id, client_id, customer_name, customer_phone, customer_email,
        product_id, product_name, product_specs, quantity, unit_cost, subtotal,
        points_redeemed, loyalty_discount, shipping_fee,
        delivery_method, shipping_zone_id, pickup_point_id, pickup_point_name, shipping_zone_name, delivery_address,
        total_price, points_earned, status, payment_status, artwork_note
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'recebido', 'pendente', ?)`
    )
    .run(
      orderNumber,
      authUser?.id ?? null,
      client.id,
      customerName,
      normalizedPhone,
      customerEmail,
      priced.id,
      priced.name,
      productSpecs,
      priced.quantity * lots,
      totalCost,
      subtotal,
      pointsRedeemed,
      loyaltyDiscount,
      shippingFee,
      deliveryMethod,
      shippingZoneId,
      pickupPointId,
      pickupPointName,
      shippingZoneName,
      deliveryAddress,
      totalPrice,
      pointsEarned,
      artworkNote
    );

  const orderId = Number(orderRes.lastInsertRowid);

  // Update loyalty ledger
  if (pointsRedeemed > 0) {
    db.prepare(`UPDATE clients SET loyalty_points = MAX(0, loyalty_points - ?) WHERE id = ?`).run(
      pointsRedeemed,
      client.id
    );
    db.prepare(
      `INSERT INTO loyalty_transactions (client_id, order_id, type, points, description) VALUES (?, ?, 'redeem', ?, ?)`
    ).run(client.id, orderId, -pointsRedeemed, `Resgate no pedido ${orderNumber}`);
  }

  if (pointsEarned > 0) {
    db.prepare(`UPDATE clients SET loyalty_points = loyalty_points + ? WHERE id = ?`).run(
      pointsEarned,
      client.id
    );
    db.prepare(
      `INSERT INTO loyalty_transactions (client_id, order_id, type, points, description) VALUES (?, ?, 'earn', ?, ?)`
    ).run(client.id, orderId, pointsEarned, `Pontos acumulados no pedido ${orderNumber} (${multiplier}x)`);
  }

  // Send automatic WhatsApp order confirmation
  if (settings.autoNotifyOrderStatus) {
    const deliverySummary =
      deliveryMethod === 'retirada'
        ? `Retirada gratuita em ${pickupPointName || 'Ponto Megaflood'}`
        : `Entrega (${shippingZoneName || 'Frete'} — ${shippingFee === 0 ? 'Grátis' : `R$ ${shippingFee.toFixed(2).replace('.', ',')}`})`;
    const confirmText = `Olá ${customerName.split(' ')[0]}! Recebemos seu pedido ${orderNumber} na Megaflood (${priced.quantity * lots} un. ${priced.name} — Total: R$ ${totalPrice.toFixed(2).replace('.', ',')}). ${deliverySummary}. Prazo previsto: ${settings.defaultDeliveryDays} dias úteis. Você ganhou +${pointsEarned} pts no Clube Megaflood!`;
    await ensureConversationAndSend(normalizedPhone, customerName, client.id, confirmText, 'order_update');
  }

  const created = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(orderId);
  res.status(201).json({ order: hydrateOrder(created) });
});

// =========================
// PUBLIC DIGITAL QUOTE FORM
// =========================

app.post('/api/quotes', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const rawPhone = String(req.body?.phone || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase() || null;
  const company = String(req.body?.company || '').trim() || null;
  const serviceType = String(req.body?.serviceType || 'Projeto Digital Megaflood').trim();
  const sourcePath = String(req.body?.sourcePath || '/').trim();
  const budgetRange = String(req.body?.budgetRange || 'A definir').trim();
  const desiredDeadline = String(req.body?.desiredDeadline || 'Flexível').trim();
  const hasDomain = Boolean(req.body?.hasDomain);
  const features = Array.isArray(req.body?.features)
    ? req.body.features.map((f: unknown) => String(f).trim()).filter(Boolean).slice(0, 15)
    : [];
  const projectDetails = String(req.body?.projectDetails || '').trim();

  const phone = normalizePhone(rawPhone);
  if (name.length < 2 || phone.length < 10) {
    res.status(400).json({ error: 'Informe seu nome completo e WhatsApp com DDD para enviarmos sua cotação.' });
    return;
  }

  try {
    let client = db
      .prepare(`SELECT * FROM clients WHERE phone = ? OR (? IS NOT NULL AND LOWER(email) = ?) LIMIT 1`)
      .get(phone, email, email) as any;

    const noteLine = `[Cotação ${serviceType}] Prazo: ${desiredDeadline} | Orçamento: ${budgetRange} | ${projectDetails || 'Sem detalhes extras.'}`;
    if (!client) {
      const ins = db
        .prepare(
          `INSERT INTO clients (name, phone, email, company, notes, loyalty_points) VALUES (?, ?, ?, ?, ?, 50)`
        )
        .run(name, phone, email, company, noteLine);
      client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(ins.lastInsertRowid);
      db.prepare(
        `INSERT INTO loyalty_transactions (client_id, type, points, description) VALUES (?, 'bonus', 50, 'Bônus de solicitação de cotação Megaflood')`
      ).run(client.id);
    }

    const countRow = db.prepare(`SELECT COUNT(*) as c FROM digital_quotes`).get() as { c: number };
    const quoteNumber = `COT-2026-${2001 + countRow.c + 1}`;

    const insQuote = db
      .prepare(
        `INSERT INTO digital_quotes (
          quote_number, client_id, name, phone, email, company, service_type, source_path,
          budget_range, desired_deadline, has_domain, features_json, project_details, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'nova')`
      )
      .run(
        quoteNumber,
        client.id,
        name,
        phone,
        email,
        company,
        serviceType,
        sourcePath,
        budgetRange,
        desiredDeadline,
        hasDomain ? 1 : 0,
        JSON.stringify(features),
        projectDetails
      );

    // Log inbound message + auto WhatsApp confirmation in CRM
    const featuresLine = features.length > 0 ? ` Recursos: ${features.join(', ')}.` : '';
    const inboundText = `Nova cotação ${quoteNumber} — ${serviceType} (${company || 'Projeto'} | Prazo: ${desiredDeadline} | Faixa: ${budgetRange}).${featuresLine} ${projectDetails}`.trim();

    let conv = db.prepare(`SELECT * FROM conversations WHERE phone = ?`).get(phone) as any;
    if (!conv) {
      const insConv = db
        .prepare(
          `INSERT INTO conversations (phone, display_name, client_id, status, unread_count, last_message_preview, last_message_at)
           VALUES (?, ?, ?, 'open', 1, ?, datetime('now'))`
        )
        .run(phone, name, client.id, inboundText.slice(0, 120));
      conv = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(insConv.lastInsertRowid);
    } else {
      db.prepare(
        `UPDATE conversations SET client_id = ?, display_name = ?, unread_count = unread_count + 1, last_message_preview = ?, last_message_at = datetime('now'), status = 'open' WHERE id = ?`
      ).run(client.id, name, inboundText.slice(0, 120), conv.id);
    }

    db.prepare(
      `INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status) VALUES (?, 'inbound', ?, 'text', 'delivered')`
    ).run(conv.id, inboundText);

    const autoReply = `Olá ${name.split(' ')[0]}! Recebemos sua solicitação de cotação *${quoteNumber}* para *${serviceType}*. Vamos analisar o escopo informado e retornar em breve com o orçamento personalizado por este WhatsApp!`;
    await ensureConversationAndSend(phone, name, client.id, autoReply, 'text');

    const created = db.prepare(`SELECT * FROM digital_quotes WHERE id = ?`).get(insQuote.lastInsertRowid);
    res.status(201).json({ quote: hydrateDigitalQuote(created) });
  } catch (error) {
    console.error('Failed to create digital quote:', error);
    res.status(500).json({ error: 'Não foi possível registrar sua cotação. Tente novamente.' });
  }
});

// =========================
// ADMIN DASHBOARD & ORDERS
// =========================

app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
  const orders = db.prepare(`SELECT status, total_price, unit_cost FROM orders`).all() as any[];
  const statusBreakdown: Record<OrderStatus, number> = {
    recebido: 0,
    arte_analise: 0,
    producao: 0,
    acabamento: 0,
    enviado: 0,
    entregue: 0,
    cancelado: 0,
  };

  let totalRevenue = 0;
  let totalCost = 0;
  let activeOrders = 0;

  for (const o of orders) {
    const st = o.status as OrderStatus;
    if (statusBreakdown[st] !== undefined) {
      statusBreakdown[st]++;
    }
    if (st !== 'cancelado') {
      totalRevenue += Number(o.total_price || 0);
      totalCost += Number(o.unit_cost || 0);
    }
    if (st !== 'entregue' && st !== 'cancelado') {
      activeOrders++;
    }
  }

  const overdueReminders = (
    db.prepare(`SELECT COUNT(*) as c FROM payment_reminders WHERE status = 'atrasado'`).get() as { c: number }
  ).c;
  const unreadChats = (
    db.prepare(`SELECT COALESCE(SUM(unread_count), 0) as c FROM conversations`).get() as { c: number }
  ).c;
  const totalClients = (db.prepare(`SELECT COUNT(*) as c FROM clients`).get() as { c: number }).c;
  const loyaltyPointsIssued = (
    db.prepare(`SELECT COALESCE(SUM(loyalty_points), 0) as c FROM clients`).get() as { c: number }
  ).c;
  const pendingQuotes = (
    db
      .prepare(`SELECT COUNT(*) as c FROM digital_quotes WHERE status IN ('nova', 'em_analise')`)
      .get() as { c: number }
  ).c;

  res.json({
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    estimatedProfit: Math.round((totalRevenue - totalCost) * 100) / 100,
    activeOrders,
    overdueReminders,
    unreadChats,
    totalClients,
    loyaltyPointsIssued,
    pendingQuotes,
    statusBreakdown,
  });
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  const rows = db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all() as any[];
  res.json({ orders: rows.map(hydrateOrder) });
});

app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Pedido não encontrado.' });
    return;
  }

  const nextStatus = req.body?.status ? (String(req.body.status) as OrderStatus) : (existing.status as OrderStatus);
  if (!VALID_ORDER_STATUSES.has(nextStatus)) {
    res.status(400).json({ error: 'Status de pedido inválido.' });
    return;
  }

  const nextPayment = req.body?.paymentStatus
    ? String(req.body.paymentStatus)
    : existing.payment_status;
  if (!['pendente', 'pago', 'atrasado'].includes(nextPayment)) {
    res.status(400).json({ error: 'Status de pagamento inválido.' });
    return;
  }

  const artworkNote =
    req.body?.artworkNote !== undefined ? String(req.body.artworkNote || '').trim() || null : existing.artwork_note;
  const trackingCode =
    req.body?.trackingCode !== undefined ? String(req.body.trackingCode || '').trim() || null : existing.tracking_code;
  const notifyCustomer = req.body?.notifyCustomer !== false;

  db.prepare(
    `UPDATE orders
     SET status = ?, payment_status = ?, artwork_note = ?, tracking_code = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(nextStatus, nextPayment, artworkNote, trackingCode, id);

  let notificationSent = false;
  const settings = getPricingSettings();
  if (notifyCustomer && settings.autoNotifyOrderStatus && nextStatus !== existing.status) {
    const label = ORDER_STATUS_LABELS[nextStatus];
    const trackingLine = trackingCode ? ` Código de rastreio: ${trackingCode}.` : '';
    const msg = `Atualização Megaflood — Pedido ${existing.order_number}: o status do seu projeto mudou para *${label}*.${trackingLine} Qualquer dúvida, responda esta mensagem!`;
    await ensureConversationAndSend(
      existing.customer_phone,
      existing.customer_name,
      existing.client_id,
      msg,
      'order_update'
    );
    notificationSent = true;
  }

  const updated = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(id);
  res.json({ order: hydrateOrder(updated), notificationSent });
});

// =========================
// ADMIN FUTURA CSV & PRICING
// =========================

app.get('/api/admin/pricing', requireAdmin, (_req, res) => {
  const settings = getPricingSettings();
  const rows = db.prepare(`SELECT * FROM products ORDER BY category, id`).all() as any[];
  res.json({
    settings,
    products: rows.map((r) => computeProductPricing(r, settings)),
  });
});

app.put('/api/admin/pricing/settings', requireAdmin, (req, res) => {
  const globalMarginPercent = Number(req.body?.globalMarginPercent);
  const categoryMargins = req.body?.categoryMargins;
  const pointsPerReal = Number(req.body?.pointsPerReal ?? 1);
  const pointValueReais = Number(req.body?.pointValueReais ?? 0.05);
  const autoNotifyOrderStatus = Boolean(req.body?.autoNotifyOrderStatus ?? true);
  const autoNotifyPaymentReminder = Boolean(req.body?.autoNotifyPaymentReminder ?? true);

  if (!Number.isFinite(globalMarginPercent) || globalMarginPercent < 0 || globalMarginPercent > 500) {
    res.status(400).json({ error: 'Informe uma margem global entre 0% e 500%.' });
    return;
  }

  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  upsert.run('global_margin_percent', String(globalMarginPercent));
  if (categoryMargins && typeof categoryMargins === 'object') {
    upsert.run('category_margins', JSON.stringify(categoryMargins));
  }
  upsert.run('points_per_real', String(Math.max(0.1, Math.min(20, pointsPerReal))));
  upsert.run('point_value_reais', String(Math.max(0.01, Math.min(5, pointValueReais))));
  upsert.run('auto_notify_order_status', autoNotifyOrderStatus ? 'true' : 'false');
  upsert.run('auto_notify_payment_reminder', autoNotifyPaymentReminder ? 'true' : 'false');

  const settings = getPricingSettings();
  const rows = db.prepare(`SELECT * FROM products ORDER BY category, id`).all() as any[];
  res.json({
    settings,
    products: rows.map((r) => computeProductPricing(r, settings)),
  });
});

app.patch('/api/admin/pricing/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Produto não encontrado.' });
    return;
  }

  const customMargin =
    req.body?.customMarginPercent === null || req.body?.customMarginPercent === ''
      ? null
      : Number(req.body?.customMarginPercent);
  const supplierCost =
    req.body?.supplierCost !== undefined ? Number(req.body.supplierCost) : Number(existing.supplier_cost);
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;

  if (!Number.isFinite(supplierCost) || supplierCost <= 0) {
    res.status(400).json({ error: 'Custo do fornecedor deve ser maior que zero.' });
    return;
  }
  if (customMargin !== null && (!Number.isFinite(customMargin) || customMargin < 0 || customMargin > 500)) {
    res.status(400).json({ error: 'Margem personalizada inválida.' });
    return;
  }

  db.prepare(
    `UPDATE products SET supplier_cost = ?, custom_margin_percent = ?, active = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(supplierCost, customMargin, active, id);

  const settings = getPricingSettings();
  const updated = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id) as any;
  res.json({ product: computeProductPricing(updated, settings) });
});

app.post('/api/admin/pricing/import-csv', requireAdmin, (req, res) => {
  const csvContent = String(req.body?.csvContent || '');
  if (!csvContent.trim()) {
    res.status(400).json({ error: 'Envie o conteúdo do arquivo CSV da Futura.' });
    return;
  }

  const { items, errors } = parseFuturaCsv(csvContent);
  if (items.length === 0) {
    res.status(400).json({ error: errors[0] || 'Nenhum produto válido encontrado no CSV.', errors });
    return;
  }

  const upsert = db.prepare(`
    INSERT INTO products (sku, category, name, format, paper, finish, quantity, supplier_cost, production_days, image_url, active)
    VALUES (@sku, @category, @name, @format, @paper, @finish, @quantity, @supplier_cost, @production_days, @image_url, 1)
    ON CONFLICT(sku) DO UPDATE SET
      category = excluded.category,
      name = excluded.name,
      format = excluded.format,
      paper = excluded.paper,
      finish = excluded.finish,
      quantity = excluded.quantity,
      supplier_cost = excluded.supplier_cost,
      production_days = excluded.production_days,
      updated_at = datetime('now')
  `);

  const runBatch = db.transaction((rows: typeof items) => {
    for (const item of rows) {
      upsert.run({
        sku: item.sku,
        category: item.category,
        name: item.name,
        format: item.format,
        paper: item.paper,
        finish: item.finish,
        quantity: item.quantity,
        supplier_cost: item.supplierCost,
        production_days: item.productionDays,
        image_url: pickImageForCategory(item.category),
      });
    }
  });

  runBatch(items);

  const settings = getPricingSettings();
  const allRows = db.prepare(`SELECT * FROM products ORDER BY category, id`).all() as any[];
  res.json({
    importedCount: items.length,
    warnings: errors,
    products: allRows.map((r) => computeProductPricing(r, settings)),
  });
});

app.get('/api/admin/pricing/sample-csv', requireAdmin, (_req, res) => {
  const csv = generateSampleFuturaCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="tabela-futura-megaflood.csv"');
  res.send(csv);
});

// =========================
// ADMIN WHATSAPP CRM & EVOLUTION API
// =========================

app.get('/api/admin/evolution/status', requireAdmin, async (_req, res) => {
  const status = await getEvolutionStatus();
  res.json(status);
});

app.post('/api/admin/evolution/qr', requireAdmin, async (_req, res) => {
  const status = await generateEvolutionQrCode();
  res.json(status);
});

app.post('/api/admin/evolution/sandbox-connect', requireAdmin, async (req, res) => {
  const connected = Boolean(req.body?.connected);
  confirmSandboxPairing(connected);
  const status = await getEvolutionStatus();
  res.json(status);
});

app.get('/api/admin/crm/conversations', requireAdmin, (_req, res) => {
  const rows = db.prepare(`SELECT * FROM conversations ORDER BY last_message_at DESC`).all() as any[];
  const conversations = rows.map((conv) => {
    const clientRow = conv.client_id
      ? db.prepare(`SELECT * FROM clients WHERE id = ?`).get(conv.client_id)
      : null;
    return {
      id: conv.id,
      phone: conv.phone,
      displayName: conv.display_name,
      clientId: conv.client_id,
      client: clientRow ? hydrateClient(clientRow) : null,
      status: conv.status,
      unreadCount: Number(conv.unread_count || 0),
      lastMessagePreview: conv.last_message_preview,
      lastMessageAt: conv.last_message_at,
    };
  });
  res.json({ conversations });
});

app.get('/api/admin/crm/conversations/:id/messages', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const conv = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(id) as any;
  if (!conv) {
    res.status(404).json({ error: 'Conversa não encontrada.' });
    return;
  }

  db.prepare(`UPDATE conversations SET unread_count = 0 WHERE id = ?`).run(id);
  const msgs = db
    .prepare(`SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, id ASC`)
    .all(id) as any[];

  res.json({
    messages: msgs.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      direction: m.direction,
      body: m.body,
      messageType: m.message_type,
      deliveryStatus: m.delivery_status,
      createdAt: m.created_at,
    })),
  });
});

app.post('/api/admin/crm/conversations/:id/messages', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const body = String(req.body?.body || '').trim();
  const messageType = (req.body?.messageType || 'text') as
    | 'text'
    | 'order_update'
    | 'payment_reminder'
    | 'loyalty';

  if (!body) {
    res.status(400).json({ error: 'Digite uma mensagem antes de enviar.' });
    return;
  }

  const conv = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(id) as any;
  if (!conv) {
    res.status(404).json({ error: 'Conversa não encontrada.' });
    return;
  }

  const dispatch = await dispatchWhatsAppMessage(conv.phone, body);
  const inserted = db
    .prepare(
      `INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status)
       VALUES (?, 'outbound', ?, ?, ?)`
    )
    .run(id, body, messageType, dispatch.status);

  db.prepare(
    `UPDATE conversations SET last_message_preview = ?, last_message_at = datetime('now'), status = 'open' WHERE id = ?`
  ).run(`Você: ${body.slice(0, 110)}`, id);

  const created = db.prepare(`SELECT * FROM messages WHERE id = ?`).get(inserted.lastInsertRowid) as any;
  res.status(201).json({
    message: {
      id: created.id,
      conversationId: created.conversation_id,
      direction: created.direction,
      body: created.body,
      messageType: created.message_type,
      deliveryStatus: created.delivery_status,
      createdAt: created.created_at,
    },
    deliveredVia: dispatch.deliveredVia,
  });
});

app.get('/api/admin/crm/clients', requireAdmin, (_req, res) => {
  const rows = db.prepare(`SELECT * FROM clients ORDER BY loyalty_points DESC, created_at DESC`).all() as any[];
  res.json({ clients: rows.map(hydrateClient) });
});

app.get('/api/admin/crm/clients/:id/orders', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const rows = db.prepare(`SELECT * FROM orders WHERE client_id = ? ORDER BY created_at DESC`).all(id) as any[];
  res.json({ orders: rows.map(hydrateOrder) });
});

app.post('/api/admin/crm/clients', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const phone = normalizePhone(String(req.body?.phone || ''));
  const email = String(req.body?.email || '').trim().toLowerCase() || null;
  const company = String(req.body?.company || '').trim() || null;
  const neighborhood = String(req.body?.neighborhood || '').trim() || null;
  const notes = String(req.body?.notes || '').trim() || null;
  const conversationId = req.body?.conversationId ? Number(req.body.conversationId) : null;

  if (name.length < 2 || phone.length < 10) {
    res.status(400).json({ error: 'Informe nome e WhatsApp válido com DDD.' });
    return;
  }

  let clientRow = db.prepare(`SELECT * FROM clients WHERE phone = ?`).get(phone) as any;
  if (clientRow) {
    db.prepare(
      `UPDATE clients SET name = ?, email = COALESCE(?, email), company = COALESCE(?, company), neighborhood = COALESCE(?, neighborhood), notes = COALESCE(?, notes) WHERE id = ?`
    ).run(name, email, company, neighborhood, notes, clientRow.id);
  } else {
    const ins = db
      .prepare(
        `INSERT INTO clients (name, phone, email, company, neighborhood, notes, loyalty_points)
         VALUES (?, ?, ?, ?, ?, ?, 50)`
      )
      .run(name, phone, email, company, neighborhood, notes);
    clientRow = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(ins.lastInsertRowid);
    db.prepare(
      `INSERT INTO loyalty_transactions (client_id, type, points, description) VALUES (?, 'bonus', 50, 'Bônus de cadastro no CRM Megaflood')`
    ).run(clientRow.id);
  }

  if (conversationId) {
    db.prepare(`UPDATE conversations SET client_id = ?, display_name = ? WHERE id = ?`).run(
      clientRow.id,
      name,
      conversationId
    );
  } else {
    db.prepare(`UPDATE conversations SET client_id = ?, display_name = ? WHERE phone = ?`).run(
      clientRow.id,
      name,
      phone
    );
  }

  const fresh = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(clientRow.id);
  res.status(201).json({ client: hydrateClient(fresh) });
});

app.patch('/api/admin/crm/clients/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Cliente não encontrado.' });
    return;
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const email = req.body?.email !== undefined ? String(req.body.email).trim() || null : existing.email;
  const company = req.body?.company !== undefined ? String(req.body.company).trim() || null : existing.company;
  const neighborhood =
    req.body?.neighborhood !== undefined ? String(req.body.neighborhood).trim() || null : existing.neighborhood;
  const notes = req.body?.notes !== undefined ? String(req.body.notes).trim() || null : existing.notes;
  const bonusPoints = Number(req.body?.bonusPoints || 0);
  const bonusReason = String(req.body?.bonusReason || 'Ajuste manual Clube Megaflood').trim();

  db.prepare(
    `UPDATE clients SET name = ?, email = ?, company = ?, neighborhood = ?, notes = ? WHERE id = ?`
  ).run(name, email, company, neighborhood, notes, id);

  db.prepare(`UPDATE conversations SET display_name = ? WHERE client_id = ?`).run(name, id);

  if (Number.isInteger(bonusPoints) && bonusPoints !== 0) {
    db.prepare(`UPDATE clients SET loyalty_points = MAX(0, loyalty_points + ?) WHERE id = ?`).run(bonusPoints, id);
    db.prepare(
      `INSERT INTO loyalty_transactions (client_id, type, points, description) VALUES (?, ?, ?, ?)`
    ).run(id, bonusPoints > 0 ? 'bonus' : 'redeem', bonusPoints, bonusReason);
  }

  const updated = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(id);
  res.json({ client: hydrateClient(updated) });
});

// =========================
// ADMIN RECURRING PAYMENT REMINDERS
// =========================

app.get('/api/admin/reminders', requireAdmin, (_req, res) => {
  const rows = db.prepare(`SELECT * FROM payment_reminders ORDER BY due_date ASC, id DESC`).all() as any[];
  res.json({
    reminders: rows.map((r) => ({
      id: r.id,
      clientId: r.client_id,
      clientName: r.client_name,
      clientPhone: r.client_phone,
      orderNumber: r.order_number,
      description: r.description,
      amount: Number(r.amount),
      dueDate: r.due_date,
      recurrence: r.recurrence,
      status: r.status,
      lastSentAt: r.last_sent_at,
      templateMessage: r.template_message,
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/admin/reminders', requireAdmin, (req, res) => {
  const clientId = req.body?.clientId ? Number(req.body.clientId) : null;
  let clientName = String(req.body?.clientName || '').trim();
  let clientPhone = normalizePhone(String(req.body?.clientPhone || ''));

  if (clientId) {
    const c = db.prepare(`SELECT name, phone FROM clients WHERE id = ?`).get(clientId) as any;
    if (c) {
      clientName = c.name;
      clientPhone = c.phone;
    }
  }

  const description = String(req.body?.description || '').trim();
  const amount = Number(req.body?.amount);
  const dueDate = String(req.body?.dueDate || '').trim();
  const recurrence = ['unico', 'semanal', 'quinzenal', 'mensal'].includes(req.body?.recurrence)
    ? req.body.recurrence
    : 'mensal';
  const orderNumber = String(req.body?.orderNumber || '').trim() || null;

  if (!clientName || clientPhone.length < 10 || !description || !Number.isFinite(amount) || amount <= 0 || !dueDate) {
    res.status(400).json({ error: 'Preencha cliente, WhatsApp, descrição, valor e data de vencimento.' });
    return;
  }

  const formattedVal = amount.toFixed(2).replace('.', ',');
  const templateMessage =
    String(req.body?.templateMessage || '').trim() ||
    `Olá ${clientName.split(' ')[0]}! Lembrete automático Megaflood: "${description}" no valor de R$ ${formattedVal} com vencimento em ${dueDate.split('-').reverse().join('/')}. Responda PIX para receber o código copia e cola.`;

  const inserted = db
    .prepare(
      `INSERT INTO payment_reminders (client_id, client_name, client_phone, order_number, description, amount, due_date, recurrence, status, template_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'agendado', ?)`
    )
    .run(clientId, clientName, clientPhone, orderNumber, description, amount, dueDate, recurrence, templateMessage);

  const row = db.prepare(`SELECT * FROM payment_reminders WHERE id = ?`).get(inserted.lastInsertRowid) as any;
  res.status(201).json({
    reminder: {
      id: row.id,
      clientId: row.client_id,
      clientName: row.client_name,
      clientPhone: row.client_phone,
      orderNumber: row.order_number,
      description: row.description,
      amount: Number(row.amount),
      dueDate: row.due_date,
      recurrence: row.recurrence,
      status: row.status,
      lastSentAt: row.last_sent_at,
      templateMessage: row.template_message,
      createdAt: row.created_at,
    },
  });
});

app.patch('/api/admin/reminders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM payment_reminders WHERE id = ?`).get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Lembrete não encontrado.' });
    return;
  }

  const status = req.body?.status;
  if (!['agendado', 'enviado', 'pago', 'atrasado'].includes(status)) {
    res.status(400).json({ error: 'Status de lembrete inválido.' });
    return;
  }

  db.prepare(`UPDATE payment_reminders SET status = ? WHERE id = ?`).run(status, id);

  // If marking recurring reminder as paid, schedule the next cycle automatically
  if (status === 'pago' && existing.status !== 'pago' && existing.recurrence !== 'unico') {
    const nextDate = new Date(`${existing.due_date}T12:00:00Z`);
    if (existing.recurrence === 'semanal') nextDate.setUTCDate(nextDate.getUTCDate() + 7);
    if (existing.recurrence === 'quinzenal') nextDate.setUTCDate(nextDate.getUTCDate() + 15);
    if (existing.recurrence === 'mensal') nextDate.setUTCMonth(nextDate.getUTCMonth() + 1);
    const nextDueIso = nextDate.toISOString().slice(0, 10);

    db.prepare(
      `INSERT INTO payment_reminders (client_id, client_name, client_phone, order_number, description, amount, due_date, recurrence, status, template_message)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'agendado', ?)`
    ).run(
      existing.client_id,
      existing.client_name,
      existing.client_phone,
      existing.order_number,
      existing.description,
      existing.amount,
      nextDueIso,
      existing.recurrence,
      existing.template_message
    );
  }

  res.json({ ok: true });
});

app.post('/api/admin/reminders/:id/send', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const reminder = db.prepare(`SELECT * FROM payment_reminders WHERE id = ?`).get(id) as any;
  if (!reminder) {
    res.status(404).json({ error: 'Lembrete não encontrado.' });
    return;
  }

  const message = reminder.template_message.replace('{descricao}', reminder.description);
  const sent = await ensureConversationAndSend(
    reminder.client_phone,
    reminder.client_name,
    reminder.client_id,
    message,
    'payment_reminder'
  );

  db.prepare(
    `UPDATE payment_reminders SET status = CASE WHEN status = 'atrasado' THEN 'atrasado' ELSE 'enviado' END, last_sent_at = datetime('now') WHERE id = ?`
  ).run(id);

  res.json({ ok: true, ...sent });
});

app.post('/api/admin/reminders/run-due', requireAdmin, async (_req, res) => {
  const pending = db
    .prepare(`SELECT * FROM payment_reminders WHERE status IN ('agendado', 'atrasado')`)
    .all() as any[];

  let dispatchedCount = 0;
  for (const reminder of pending) {
    const message = reminder.template_message.replace('{descricao}', reminder.description);
    await ensureConversationAndSend(
      reminder.client_phone,
      reminder.client_name,
      reminder.client_id,
      message,
      'payment_reminder'
    );
    db.prepare(
      `UPDATE payment_reminders SET status = CASE WHEN status = 'atrasado' THEN 'atrasado' ELSE 'enviado' END, last_sent_at = datetime('now') WHERE id = ?`
    ).run(reminder.id);
    dispatchedCount++;
  }

  res.json({ dispatchedCount });
});

// =========================
// ADMIN LOYALTY OVERVIEW
// =========================

app.get('/api/admin/loyalty', requireAdmin, (_req, res) => {
  const settings = getPricingSettings();
  const clients = (
    db.prepare(`SELECT * FROM clients ORDER BY loyalty_points DESC`).all() as any[]
  ).map(hydrateClient);

  const transactions = (
    db
      .prepare(
        `SELECT lt.*, c.name as client_name, o.order_number
         FROM loyalty_transactions lt
         JOIN clients c ON c.id = lt.client_id
         LEFT JOIN orders o ON o.id = lt.order_id
         ORDER BY lt.created_at DESC LIMIT 40`
      )
      .all() as any[]
  ).map((t) => ({
    id: t.id,
    clientId: t.client_id,
    clientName: t.client_name,
    orderId: t.order_id,
    orderNumber: t.order_number,
    type: t.type,
    points: t.points,
    description: t.description,
    createdAt: t.created_at,
  }));

  res.json({ settings, clients, transactions });
});

// =========================
// ADMIN LOGISTICS (PICKUP POINTS & REGIONAL FREIGHT)
// =========================

app.get('/api/admin/logistics', requireAdmin, (_req, res) => {
  const settings = getPricingSettings();
  const pickupRows = db.prepare(`SELECT * FROM pickup_points ORDER BY city, name`).all() as any[];
  const zoneRows = db.prepare(`SELECT * FROM shipping_zones ORDER BY fee ASC, id ASC`).all() as any[];

  res.json({
    rules: {
      minOrderValue: settings.minOrderValue,
      defaultDeliveryDays: settings.defaultDeliveryDays,
      freeDeliveryMaxKm: settings.freeDeliveryMaxKm,
    },
    pickupPoints: pickupRows.map((r) => ({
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
    })),
    shippingZones: zoneRows.map((r) => ({
      id: r.id,
      name: r.name,
      city: r.city,
      maxKm: r.max_km !== null && r.max_km !== undefined ? Number(r.max_km) : null,
      fee: Number(r.fee || 0),
      estimatedDays: Number(r.estimated_days || 7),
      isFreeLocal: Boolean(r.is_free_local),
      active: Boolean(r.active),
      createdAt: r.created_at,
    })),
  });
});

app.put('/api/admin/logistics/rules', requireAdmin, (req, res) => {
  const minOrderValue = Number(req.body?.minOrderValue);
  const defaultDeliveryDays = Number(req.body?.defaultDeliveryDays);
  const freeDeliveryMaxKm = Number(req.body?.freeDeliveryMaxKm);

  if (!Number.isFinite(minOrderValue) || minOrderValue < 0 || minOrderValue > 5000) {
    res.status(400).json({ error: 'Valor de pedido mínimo inválido.' });
    return;
  }
  if (!Number.isFinite(defaultDeliveryDays) || defaultDeliveryDays < 1 || defaultDeliveryDays > 60) {
    res.status(400).json({ error: 'Prazo padrão em dias úteis inválido.' });
    return;
  }
  if (!Number.isFinite(freeDeliveryMaxKm) || freeDeliveryMaxKm < 0 || freeDeliveryMaxKm > 100) {
    res.status(400).json({ error: 'Raio de entrega grátis inválido.' });
    return;
  }

  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  upsert.run('min_order_value', String(Math.round(minOrderValue * 100) / 100));
  upsert.run('default_delivery_days', String(Math.round(defaultDeliveryDays)));
  upsert.run('free_delivery_max_km', String(Math.round(freeDeliveryMaxKm * 10) / 10));

  res.json({
    rules: {
      minOrderValue: Math.round(minOrderValue * 100) / 100,
      defaultDeliveryDays: Math.round(defaultDeliveryDays),
      freeDeliveryMaxKm: Math.round(freeDeliveryMaxKm * 10) / 10,
    },
  });
});

app.post('/api/admin/logistics/pickup-points', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const city = String(req.body?.city || '').trim();
  const state = String(req.body?.state || 'SP').trim().toUpperCase().slice(0, 2) || 'SP';
  const neighborhood = String(req.body?.neighborhood || '').trim();
  const address = String(req.body?.address || '').trim();
  const hours = String(req.body?.hours || 'Seg a Sex: 09h às 18h').trim();
  const phone = String(req.body?.phone || '').trim() || null;

  if (name.length < 2 || city.length < 2 || address.length < 4) {
    res.status(400).json({ error: 'Preencha nome do ponto, cidade e endereço.' });
    return;
  }

  const ins = db
    .prepare(
      `INSERT INTO pickup_points (name, city, state, neighborhood, address, hours, phone, active)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    )
    .run(name, city, state, neighborhood || 'Centro', address, hours, phone);

  const row = db.prepare(`SELECT * FROM pickup_points WHERE id = ?`).get(ins.lastInsertRowid) as any;
  res.status(201).json({
    pickupPoint: {
      id: row.id,
      name: row.name,
      city: row.city,
      state: row.state,
      neighborhood: row.neighborhood,
      address: row.address,
      hours: row.hours,
      phone: row.phone,
      active: Boolean(row.active),
      createdAt: row.created_at,
    },
  });
});

app.patch('/api/admin/logistics/pickup-points/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM pickup_points WHERE id = ?`).get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Ponto de retirada não encontrado.' });
    return;
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const city = req.body?.city !== undefined ? String(req.body.city).trim() : existing.city;
  const state = req.body?.state !== undefined ? String(req.body.state).trim().toUpperCase().slice(0, 2) : existing.state;
  const neighborhood = req.body?.neighborhood !== undefined ? String(req.body.neighborhood).trim() : existing.neighborhood;
  const address = req.body?.address !== undefined ? String(req.body.address).trim() : existing.address;
  const hours = req.body?.hours !== undefined ? String(req.body.hours).trim() : existing.hours;
  const phone = req.body?.phone !== undefined ? String(req.body.phone).trim() || null : existing.phone;
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;

  db.prepare(
    `UPDATE pickup_points SET name = ?, city = ?, state = ?, neighborhood = ?, address = ?, hours = ?, phone = ?, active = ? WHERE id = ?`
  ).run(name, city, state, neighborhood, address, hours, phone, active, id);

  res.json({ ok: true });
});

app.delete('/api/admin/logistics/pickup-points/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare(`DELETE FROM pickup_points WHERE id = ?`).run(id);
  res.json({ ok: true });
});

app.post('/api/admin/logistics/shipping-zones', requireAdmin, (req, res) => {
  const name = String(req.body?.name || '').trim();
  const city = String(req.body?.city || '').trim();
  const maxKm = req.body?.maxKm !== undefined && req.body?.maxKm !== '' && req.body?.maxKm !== null ? Number(req.body.maxKm) : null;
  const fee = Number(req.body?.fee ?? 0);
  const estimatedDays = Number(req.body?.estimatedDays ?? 7);
  const isFreeLocal = Boolean(req.body?.isFreeLocal || fee === 0);

  if (name.length < 2 || city.length < 2 || !Number.isFinite(fee) || fee < 0) {
    res.status(400).json({ error: 'Preencha nome da região, cidade e valor de frete válido.' });
    return;
  }

  const ins = db
    .prepare(
      `INSERT INTO shipping_zones (name, city, max_km, fee, estimated_days, is_free_local, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    )
    .run(name, city, maxKm, Math.round(fee * 100) / 100, Math.max(1, Math.round(estimatedDays)), isFreeLocal ? 1 : 0);

  const row = db.prepare(`SELECT * FROM shipping_zones WHERE id = ?`).get(ins.lastInsertRowid) as any;
  res.status(201).json({
    shippingZone: {
      id: row.id,
      name: row.name,
      city: row.city,
      maxKm: row.max_km !== null && row.max_km !== undefined ? Number(row.max_km) : null,
      fee: Number(row.fee || 0),
      estimatedDays: Number(row.estimated_days || 7),
      isFreeLocal: Boolean(row.is_free_local),
      active: Boolean(row.active),
      createdAt: row.created_at,
    },
  });
});

app.patch('/api/admin/logistics/shipping-zones/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM shipping_zones WHERE id = ?`).get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Região de frete não encontrada.' });
    return;
  }

  const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
  const city = req.body?.city !== undefined ? String(req.body.city).trim() : existing.city;
  const fee = req.body?.fee !== undefined ? Number(req.body.fee) : Number(existing.fee);
  const estimatedDays = req.body?.estimatedDays !== undefined ? Number(req.body.estimatedDays) : Number(existing.estimated_days);
  const active = req.body?.active !== undefined ? (req.body.active ? 1 : 0) : existing.active;
  const isFreeLocal = fee === 0 ? 1 : 0;

  if (!Number.isFinite(fee) || fee < 0) {
    res.status(400).json({ error: 'Valor de frete inválido.' });
    return;
  }

  db.prepare(
    `UPDATE shipping_zones SET name = ?, city = ?, fee = ?, estimated_days = ?, is_free_local = ?, active = ? WHERE id = ?`
  ).run(name, city, Math.round(fee * 100) / 100, Math.max(1, Math.round(estimatedDays)), isFreeLocal, active, id);

  res.json({ ok: true });
});

app.delete('/api/admin/logistics/shipping-zones/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare(`DELETE FROM shipping_zones WHERE id = ?`).run(id);
  res.json({ ok: true });
});

// =========================
// ADMIN DIGITAL QUOTES
// =========================

app.get('/api/admin/quotes', requireAdmin, (_req, res) => {
  const rows = db.prepare(`SELECT * FROM digital_quotes ORDER BY created_at DESC`).all() as any[];
  res.json({ quotes: rows.map(hydrateDigitalQuote) });
});

app.patch('/api/admin/quotes/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare(`SELECT * FROM digital_quotes WHERE id = ?`).get(id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Cotação não encontrada.' });
    return;
  }

  const validStatuses = ['nova', 'em_analise', 'orcada', 'aprovada', 'recusada'];
  const status = req.body?.status && validStatuses.includes(req.body.status) ? req.body.status : existing.status;
  const quotedPrice =
    req.body?.quotedPrice === null || req.body?.quotedPrice === ''
      ? null
      : req.body?.quotedPrice !== undefined
        ? Number(req.body.quotedPrice)
        : existing.quoted_price;
  const adminNotes =
    req.body?.adminNotes !== undefined ? String(req.body.adminNotes || '').trim() || null : existing.admin_notes;
  const sendWhatsApp = Boolean(req.body?.sendWhatsApp);

  if (quotedPrice !== null && (!Number.isFinite(quotedPrice) || quotedPrice < 0)) {
    res.status(400).json({ error: 'Valor da cotação inválido.' });
    return;
  }

  db.prepare(
    `UPDATE digital_quotes SET status = ?, quoted_price = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(status, quotedPrice, adminNotes, id);

  let whatsappSent = false;
  if (sendWhatsApp) {
    const valueLine =
      quotedPrice !== null
        ? ` Investimento estimado: *R$ ${Number(quotedPrice).toFixed(2).replace('.', ',')}*.`
        : '';
    const notesLine = adminNotes ? `\nObservações: ${adminNotes}` : '';
    const msg = `Olá ${String(existing.name).split(' ')[0]}! Sua cotação *${existing.quote_number}* (${existing.service_type}) está pronta!${valueLine}${notesLine}\n\nResponda por aqui se quiser aprovar ou ajustar algum detalhe.`;
    await ensureConversationAndSend(existing.phone, existing.name, existing.client_id, msg, 'text');
    whatsappSent = true;
  }

  const updated = db.prepare(`SELECT * FROM digital_quotes WHERE id = ?`).get(id);
  res.json({ quote: hydrateDigitalQuote(updated), whatsappSent });
});

// =========================
// ADMIN OPENAI AI ATTENDANT & EVOLUTION WEBHOOK
// =========================

app.get('/api/admin/openai/config', requireAdmin, (_req, res) => {
  res.json(getOpenAiAgentStatus());
});

app.put('/api/admin/openai/config', requireAdmin, (req, res) => {
  const enabled = Boolean(req.body?.enabled ?? true);
  const model = String(req.body?.model || 'gpt-4o-mini').trim();
  const systemPrompt = String(req.body?.systemPrompt || '').trim();

  const upsert = db.prepare(
    `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`
  );
  upsert.run('openai_enabled', enabled ? 'true' : 'false');
  if (model.length >= 3 && model.length <= 80) {
    upsert.run('openai_model', model);
  }
  if (systemPrompt.length >= 20) {
    upsert.run('openai_system_prompt', systemPrompt);
  }

  res.json(getOpenAiAgentStatus());
});

app.post('/api/admin/crm/conversations/:id/simulate-inbound', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const body = String(req.body?.body || '').trim();
  if (!body) {
    res.status(400).json({ error: 'Digite a mensagem simulada do cliente.' });
    return;
  }

  const conv = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(id) as any;
  if (!conv) {
    res.status(404).json({ error: 'Conversa não encontrada.' });
    return;
  }

  const inRes = db
    .prepare(
      `INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status)
       VALUES (?, 'inbound', ?, 'text', 'delivered')`
    )
    .run(id, body);

  db.prepare(
    `UPDATE conversations SET last_message_preview = ?, last_message_at = datetime('now'), status = 'open' WHERE id = ?`
  ).run(body.slice(0, 120), id);

  const inboundMessage = db.prepare(`SELECT * FROM messages WHERE id = ?`).get(inRes.lastInsertRowid) as any;

  const settings = getPricingSettings();
  let aiMessage: any = null;
  let aiMeta: { usedOpenAi: boolean; createdOrderNumber?: string; createdQuoteNumber?: string } | null = null;

  if (settings.openaiEnabled) {
    const aiResult = await processIncomingWhatsAppWithAI({
      conversationId: id,
      phone: conv.phone,
      senderName: conv.display_name,
      messageText: body,
    });
    const dispatch = await dispatchWhatsAppMessage(conv.phone, aiResult.replyText);
    const outRes = db
      .prepare(
        `INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status)
         VALUES (?, 'outbound', ?, 'ai_reply', ?)`
      )
      .run(id, aiResult.replyText, dispatch.status);
    db.prepare(
      `UPDATE conversations SET last_message_preview = ?, last_message_at = datetime('now') WHERE id = ?`
    ).run(`IA: ${aiResult.replyText.slice(0, 110)}`, id);

    aiMessage = db.prepare(`SELECT * FROM messages WHERE id = ?`).get(outRes.lastInsertRowid) as any;
    aiMeta = {
      usedOpenAi: aiResult.usedOpenAi,
      createdOrderNumber: aiResult.createdOrderNumber,
      createdQuoteNumber: aiResult.createdQuoteNumber,
    };
  }

  res.status(201).json({
    inboundMessage: {
      id: inboundMessage.id,
      conversationId: inboundMessage.conversation_id,
      direction: inboundMessage.direction,
      body: inboundMessage.body,
      messageType: inboundMessage.message_type,
      deliveryStatus: inboundMessage.delivery_status,
      createdAt: inboundMessage.created_at,
    },
    aiMessage: aiMessage
      ? {
          id: aiMessage.id,
          conversationId: aiMessage.conversation_id,
          direction: aiMessage.direction,
          body: aiMessage.body,
          messageType: aiMessage.message_type,
          deliveryStatus: aiMessage.delivery_status,
          createdAt: aiMessage.created_at,
        }
      : null,
    aiMeta,
  });
});

// Evolution API v2 Incoming WhatsApp Webhook (connects live WhatsApp to OpenAI Attendant)
app.post('/api/webhooks/evolution', async (req, res) => {
  const configuredSecret = process.env.EVOLUTION_WEBHOOK_SECRET?.trim();
  if (configuredSecret) {
    const provided = String(req.headers['x-webhook-secret'] || req.headers['apikey'] || '').trim();
    const a = Buffer.from(provided);
    const b = Buffer.from(configuredSecret);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      res.status(401).json({ error: 'Assinatura do webhook inválida.' });
      return;
    }
  }

  try {
    const data = req.body?.data || req.body;
    const key = data?.key || {};
    if (key.fromMe) {
      res.json({ ok: true, ignored: 'outbound' });
      return;
    }

    const remoteJid = String(key.remoteJid || data?.phone || '');
    if (remoteJid.endsWith('@g.us')) {
      res.json({ ok: true, ignored: 'group' });
      return;
    }

    const phone = normalizePhone(remoteJid.replace(/@s\.whatsapp\.net$/, ''));
    const text = String(
      data?.message?.conversation ||
        data?.message?.extendedTextMessage?.text ||
        data?.text ||
        ''
    ).trim();
    const pushName = String(data?.pushName || '').trim();

    if (phone.length < 10 || !text) {
      res.json({ ok: true, ignored: 'empty' });
      return;
    }

    const existingClient = db.prepare(`SELECT id, name FROM clients WHERE phone = ? LIMIT 1`).get(phone) as
      | { id: number; name: string }
      | undefined;
    const displayName = existingClient?.name || pushName || formatBrazilianPhone(phone);

    let conv = db.prepare(`SELECT * FROM conversations WHERE phone = ?`).get(phone) as any;
    if (!conv) {
      const ins = db
        .prepare(
          `INSERT INTO conversations (phone, display_name, client_id, status, unread_count, last_message_preview, last_message_at)
           VALUES (?, ?, ?, 'open', 1, ?, datetime('now'))`
        )
        .run(phone, displayName, existingClient?.id ?? null, text.slice(0, 120));
      conv = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(ins.lastInsertRowid);
    } else {
      db.prepare(
        `UPDATE conversations SET unread_count = unread_count + 1, last_message_preview = ?, last_message_at = datetime('now'), status = 'open' WHERE id = ?`
      ).run(text.slice(0, 120), conv.id);
    }

    db.prepare(
      `INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status) VALUES (?, 'inbound', ?, 'text', 'delivered')`
    ).run(conv.id, text);

    const settings = getPricingSettings();
    let createdOrderNumber: string | undefined;
    if (settings.openaiEnabled) {
      const aiResult = await processIncomingWhatsAppWithAI({
        conversationId: conv.id,
        phone,
        senderName: displayName,
        messageText: text,
      });
      await ensureConversationAndSend(phone, displayName, existingClient?.id ?? null, aiResult.replyText, 'ai_reply');
      createdOrderNumber = aiResult.createdOrderNumber;
    }

    res.json({ ok: true, conversationId: conv.id, createdOrderNumber });
  } catch (err) {
    console.error('Evolution webhook error:', err);
    res.status(500).json({ error: 'Erro ao processar webhook do WhatsApp.' });
  }
});

// =========================
// SEO SITEMAP, ROBOTS & DIGITAL LEADS
// =========================

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildSeoHeadHtml(routePath: string): string {
  const page = getSeoPageForPath(routePath);
  const canonicalUrl = `${SITE_ORIGIN}${page.path === '/' ? '/' : page.path}`;
  const fullImageUrl = `${SITE_ORIGIN}${page.heroImage}`;
  const jsonLd = JSON.stringify(buildStructuredDataGraph(page, SITE_ORIGIN)).replace(/<\/script/gi, '<\\/script');

  return `<title>${escapeHtmlAttr(page.title)}</title>
    <meta name="description" content="${escapeHtmlAttr(page.description)}" />
    <meta name="keywords" content="${escapeHtmlAttr(page.keywords)}" />
    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="pt_BR" />
    <meta property="og:site_name" content="${escapeHtmlAttr(SITE_NAME)}" />
    <meta property="og:title" content="${escapeHtmlAttr(page.title)}" />
    <meta property="og:description" content="${escapeHtmlAttr(page.description)}" />
    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />
    <meta property="og:image" content="${escapeHtmlAttr(fullImageUrl)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtmlAttr(page.title)}" />
    <meta name="twitter:description" content="${escapeHtmlAttr(page.description)}" />
    <meta name="twitter:image" content="${escapeHtmlAttr(fullImageUrl)}" />
    <script id="megaflood-jsonld" type="application/ld+json">${jsonLd}</script>`;
}

app.get('/sitemap.xml', (_req, res) => {
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(buildSitemapXml(SITE_ORIGIN));
});

app.get('/robots.txt', (_req, res) => {
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`
  );
});

app.post('/api/leads', async (req, res) => {
  const name = String(req.body?.name || '').trim();
  const rawPhone = String(req.body?.phone || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase() || null;
  const company = String(req.body?.company || '').trim() || null;
  const serviceName = String(req.body?.serviceName || 'Projeto Digital Megaflood').trim();
  const projectDetails = String(req.body?.projectDetails || '').trim();
  const sourcePath = String(req.body?.sourcePath || '/').trim();

  const phone = normalizePhone(rawPhone);
  if (name.length < 2 || phone.length < 10) {
    res.status(400).json({ error: 'Informe seu nome e WhatsApp com DDD para receber o orçamento.' });
    return;
  }

  try {
    let client = db
      .prepare(`SELECT * FROM clients WHERE phone = ? OR (? IS NOT NULL AND LOWER(email) = ?) LIMIT 1`)
      .get(phone, email, email) as any;

    const noteLine = `[Lead SEO ${sourcePath}] ${serviceName}: ${projectDetails || 'Solicitou diagnóstico.'}`;

    if (!client) {
      const ins = db
        .prepare(
          `INSERT INTO clients (name, phone, email, company, notes, loyalty_points)
           VALUES (?, ?, ?, ?, ?, 50)`
        )
        .run(name, phone, email, company, noteLine);
      client = db.prepare(`SELECT * FROM clients WHERE id = ?`).get(ins.lastInsertRowid);
      db.prepare(
        `INSERT INTO loyalty_transactions (client_id, type, points, description) VALUES (?, 'bonus', 50, 'Bônus de cadastro Clube Megaflood')`
      ).run(client.id);
    } else {
      const mergedNotes = [client.notes, noteLine].filter(Boolean).join('\n');
      db.prepare(
        `UPDATE clients SET company = COALESCE(?, company), email = COALESCE(?, email), notes = ? WHERE id = ?`
      ).run(company, email, mergedNotes, client.id);
    }

    // Create/update inbound WhatsApp lead message + outbound automatic confirmation
    let conv = db.prepare(`SELECT * FROM conversations WHERE phone = ?`).get(phone) as any;
    const inboundText = `Olá! Solicitei orçamento pela página "${serviceName}" (${company || 'Atibaia'}). ${projectDetails}`.trim();

    if (!conv) {
      const insConv = db
        .prepare(
          `INSERT INTO conversations (phone, display_name, client_id, status, unread_count, last_message_preview, last_message_at)
           VALUES (?, ?, ?, 'open', 1, ?, datetime('now'))`
        )
        .run(phone, name, client.id, inboundText.slice(0, 120));
      conv = db.prepare(`SELECT * FROM conversations WHERE id = ?`).get(insConv.lastInsertRowid);
    } else {
      db.prepare(
        `UPDATE conversations SET client_id = ?, display_name = ?, unread_count = unread_count + 1, last_message_preview = ?, last_message_at = datetime('now'), status = 'open' WHERE id = ?`
      ).run(client.id, name, inboundText.slice(0, 120), conv.id);
    }

    db.prepare(
      `INSERT INTO messages (conversation_id, direction, body, message_type, delivery_status)
       VALUES (?, 'inbound', ?, 'text', 'delivered')`
    ).run(conv.id, inboundText);

    const autoReply = `Olá ${name.split(' ')[0]}! Recebemos sua solicitação sobre *${serviceName}* na Megaflood Atibaia. Nossa equipe já está analisando seu projeto e responderá em breve por este WhatsApp!`;
    await ensureConversationAndSend(phone, name, client.id, autoReply, 'text');

    res.status(201).json({ ok: true, clientId: client.id });
  } catch (error) {
    console.error('Failed to capture digital lead:', error);
    res.status(500).json({ error: 'Não foi possível enviar sua solicitação. Tente novamente.' });
  }
});

// =========================
// SERVER & VITE MOUNT
// =========================

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const templatePath = path.resolve(process.cwd(), 'index.html');
        let html = fs.readFileSync(templatePath, 'utf-8');
        html = html.replace('<!--SEO_HEAD-->', () => buildSeoHeadHtml(req.originalUrl));
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distTemplate = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');

    // Serve exact preserved SEO .html routes with route-specific meta & JSON-LD BEFORE static fallback
    const seoPaths = Object.keys(SEO_PAGE_MAP);
    app.get(seoPaths, (req, res) => {
      const rendered = distTemplate.replace('<!--SEO_HEAD-->', () => buildSeoHeadHtml(req.path));
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(rendered);
    });

    app.use(express.static(distDir, { index: false }));

    app.get('*', (req, res) => {
      const rendered = distTemplate.replace('<!--SEO_HEAD-->', () => buildSeoHeadHtml(req.path));
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).send(rendered);
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Megaflood Gráfica Online running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
