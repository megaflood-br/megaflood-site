import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { db, getTierFromPoints, normalizePhone } from './db.ts';
import type { AuthUser, UserRole } from '../src/types.ts';

// Runtime-only HMAC signing secret (process.env override or ephemeral random secret)
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

export interface TokenPayload {
  userId: number;
  email: string;
  role: UserRole;
  exp: number;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

export function signSessionToken(payload: Omit<TokenPayload, 'exp'>): string {
  const fullPayload: TokenPayload = {
    ...payload,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifySessionToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(providedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (!parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export const DESIGNATED_ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL || 'carlos.designer@live.com'
)
  .trim()
  .toLowerCase();

export function isDesignatedAdminEmail(email: string): boolean {
  return email.trim().toLowerCase() === DESIGNATED_ADMIN_EMAIL;
}

export function isEnvAdminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length >= 6);
}

export function getAdminUserRecord(): { id: number; name: string; email: string; phone: string | null; password_hash: string; role: string } | undefined {
  return db
    .prepare(`SELECT id, name, email, phone, password_hash, role FROM users WHERE role = 'admin' LIMIT 1`)
    .get() as
    | { id: number; name: string; email: string; phone: string | null; password_hash: string; role: string }
    | undefined;
}

export function buildAuthUser(userId: number): AuthUser | null {
  const row = db
    .prepare(`SELECT id, name, email, phone, role FROM users WHERE id = ?`)
    .get(userId) as { id: number; name: string; email: string; phone: string | null; role: UserRole } | undefined;
  if (!row) return null;

  const isSyntheticWaEmail = row.email.endsWith('@whatsapp.megaflood.local');
  const displayEmail = isSyntheticWaEmail ? '' : row.email;

  let loyaltyPoints = 0;
  if (displayEmail || row.phone) {
    const normalized = row.phone ? normalizePhone(row.phone) : '';
    const client = db
      .prepare(
        `SELECT loyalty_points FROM clients WHERE (? != '' AND LOWER(email) = LOWER(?)) OR (? != '' AND phone = ?) LIMIT 1`
      )
      .get(displayEmail, displayEmail, normalized, normalized) as { loyalty_points: number } | undefined;
    loyaltyPoints = client?.loyalty_points ?? 0;
  }

  return {
    id: row.id,
    name: row.name,
    email: displayEmail,
    phone: row.phone,
    role: row.role,
    loyaltyPoints,
    loyaltyTier: getTierFromPoints(loyaltyPoints),
  };
}

export function extractBearerUser(req: Request): AuthUser | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) return null;
  return buildAuthUser(payload.userId);
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Sessão expirada ou não autenticada. Faça login para continuar.' });
    return;
  }
  req.authUser = user;
  next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  const user = extractBearerUser(req);
  if (!user) {
    res.status(401).json({ error: 'Autenticação administrativa necessária.' });
    return;
  }
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Acesso restrito a administradores.' });
    return;
  }
  req.authUser = user;
  next();
}
