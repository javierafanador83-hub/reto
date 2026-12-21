import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import db from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SESSION_DAYS = 30;
export const COOKIE_NAME = 'duelo2027_session';

// Load server-only pepper from env var, or auto-generate a local untracked secret file in /data
// NEVER hardcode any secret or pepper inside source code.
function loadServerPepper() {
  if (process.env.PASSWORD_PEPPER && process.env.PASSWORD_PEPPER.length >= 16) {
    return process.env.PASSWORD_PEPPER;
  }
  const pepperFile = path.join(__dirname, '..', 'data', '.pepper');
  if (fs.existsSync(pepperFile)) {
    return fs.readFileSync(pepperFile, 'utf8').trim();
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(pepperFile, generated, { mode: 0o600 });
  return generated;
}

const SERVER_PEPPER = loadServerPepper();

export function validatePasswordStrength(password) {
  const pwd = String(password || '');
  if (pwd.length < 8) {
    return 'La contraseña debe tener al menos 8 caracteres.';
  }
  if (pwd.length > 128) {
    return 'La contraseña no puede superar los 128 caracteres.';
  }
  if (!/[a-z]/.test(pwd)) {
    return 'La contraseña debe incluir al menos una letra minúscula.';
  }
  if (!/[A-Z]/.test(pwd)) {
    return 'La contraseña debe incluir al menos una letra mayúscula.';
  }
  if (!/[0-9]/.test(pwd)) {
    return 'La contraseña debe incluir al menos un número.';
  }
  if (!/[^A-Za-z0-9\s]/.test(pwd)) {
    return 'La contraseña debe incluir al menos un carácter especial (ej. !@#$%&*_-).';
  }
  return null;
}

function prehashWithPepper(password) {
  return crypto.createHmac('sha256', SERVER_PEPPER).update(String(password)).digest('hex');
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const prehashed = prehashWithPepper(password);
  const derived = crypto.scryptSync(prehashed, salt, 64, { N: 16384, r: 8, p: 1 }).toString('hex');
  return `scrypt-v2:${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  const parts = String(storedHash || '').split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt-v2') return false;
  const [, salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const prehashed = prehashWithPepper(password);
  const derived = crypto.scryptSync(prehashed, salt, 64, { N: 16384, r: 8, p: 1 });
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function hashSessionToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    tokenHash,
    userId,
    expiresAt
  );
  return { token, expiresAt };
}

export function deleteSession(token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE token = ?').run(hashSessionToken(token));
}

export function parseCookies(cookieHeader = '') {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function getUserFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie || '');
  const token = cookies[COOKIE_NAME];
  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const row = db
    .prepare(
      `SELECT u.id, u.username, u.display_name, u.base_salary_monthly, u.daily_mantra, u.created_at, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(tokenHash);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    deleteSession(token);
    return null;
  }

  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    baseSalaryMonthly: row.base_salary_monthly,
    dailyMantra: row.daily_mantra,
    createdAt: row.created_at,
    sessionToken: token,
  };
}

export function setSessionCookie(res, token) {
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`
  );
}

export function clearSessionCookie(res) {
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
  );
}

export function requireAuth(req, res, next) {
  const user = getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Debes iniciar sesión para continuar.' });
  }
  req.user = user;
  next();
}

export function generateDuelCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = crypto.randomBytes(4);
  for (let i = 0; i < 4; i++) {
    suffix += chars[bytes[i] % chars.length];
  }
  return `VS27-${suffix}`;
}
