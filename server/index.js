import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import db from './db.js';
import {
  validatePasswordStrength,
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
  getUserFromRequest,
  setSessionCookie,
  clearSessionCookie,
  requireAuth,
  generateDuelCode,
} from './auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.join(__dirname, '..', 'dist');

const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '1mb' }));

// Simple in-memory anti-brute-force rate limiter for auth endpoints
const authAttempts = new Map(); // key -> { count, resetAt }
function checkAuthRateLimit(key) {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || now > entry.resetAt) return { blocked: false };
  if (entry.count >= 8) {
    return { blocked: true };
  }
  return { blocked: false };
}
function recordAuthFailure(key) {
  const now = Date.now();
  const entry = authAttempts.get(key);
  if (!entry || now > entry.resetAt) {
    authAttempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}
function clearAuthFailures(key) {
  authAttempts.delete(key);
}

const CURRENCY_MAP = {
  USD: '$',
  MXN: '$',
  COP: '$',
  ARS: '$',
  CLP: '$',
  PEN: 'S/',
  DOP: 'RD$',
  EUR: '€',
  CRC: '₡',
  GTQ: 'Q',
};

// --- SSE Real-time Duel Broadcast ---
const duelClients = new Map(); // duelId -> Set<res>

function subscribeDuel(duelId, res) {
  if (!duelClients.has(duelId)) duelClients.set(duelId, new Set());
  duelClients.get(duelId).add(res);
}

function unsubscribeDuel(duelId, res) {
  const set = duelClients.get(duelId);
  if (!set) return;
  set.delete(res);
  if (set.size === 0) duelClients.delete(duelId);
}

function broadcastDuelUpdate(duelId, event = 'update', payload = {}) {
  const set = duelClients.get(duelId);
  if (!set) return;
  const msg = `event: ${event}\ndata: ${JSON.stringify({ ts: Date.now(), ...payload })}\n\n`;
  for (const client of set) {
    try {
      client.write(msg);
    } catch {
      set.delete(client);
    }
  }
}

// --- Helpers ---
function getActiveDuelForUser(userId) {
  return db
    .prepare(
      `SELECT * FROM duels
       WHERE player1_id = ? OR player2_id = ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(userId, userId);
}

function getIsoWeekKey(dateStr) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return 'S01';
  const startOfYear = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const diffDays = Math.floor((d - startOfYear) / 86400000);
  const weekNum = Math.min(52, Math.max(1, Math.floor(diffDays / 7) + 1));
  return `S${String(weekNum).padStart(2, '0')}`;
}

function getCurrentWeekNumber() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now - start) / 86400000);
  return Math.min(52, Math.max(1, Math.floor(days / 7) + 1));
}

function computeStreakDays(userId) {
  const rows = db
    .prepare(
      `SELECT DISTINCT tx_date FROM transactions
       WHERE user_id = ? AND type = 'extra'
       ORDER BY tx_date DESC`
    )
    .all(userId);
  if (rows.length === 0) return 0;

  // Count distinct active weeks or recent streak of active weeks (Sunday check-ins!)
  const weeks = new Set(rows.map((r) => `${r.tx_date.slice(0, 4)}-${getIsoWeekKey(r.tx_date)}`));
  return weeks.size;
}

function buildDuelPayload(duel, currentUserId) {
  if (!duel) return null;

  const p1 = db
    .prepare('SELECT id, username, display_name, daily_mantra FROM users WHERE id = ?')
    .get(duel.player1_id);
  const p2 = duel.player2_id
    ? db
        .prepare('SELECT id, username, display_name, daily_mantra FROM users WHERE id = ?')
        .get(duel.player2_id)
    : null;

  const extraTxs = db
    .prepare(
      `SELECT t.id, t.user_id, t.amount, t.title, t.category, t.breakdown, t.share_in_duel, t.tx_date, t.created_at,
              u.display_name, u.username
       FROM transactions t
       JOIN users u ON u.id = t.user_id
       WHERE t.duel_id = ? AND t.type = 'extra'
       ORDER BY t.tx_date DESC, t.id DESC`
    )
    .all(duel.id);

  let p1Total = 0;
  let p2Total = 0;
  let p1Count = 0;
  let p2Count = 0;
  const weekBuckets = new Map();

  for (const tx of extraTxs) {
    const wk = getIsoWeekKey(tx.tx_date);
    if (!weekBuckets.has(wk)) weekBuckets.set(wk, { week: wk, p1: 0, p2: 0 });
    const b = weekBuckets.get(wk);
    if (tx.user_id === duel.player1_id) {
      p1Total += tx.amount;
      p1Count += 1;
      b.p1 += tx.amount;
    } else if (duel.player2_id && tx.user_id === duel.player2_id) {
      p2Total += tx.amount;
      p2Count += 1;
      b.p2 += tx.amount;
    }
  }

  // Build cumulative series sorted by week
  const sortedWeeks = [...weekBuckets.values()].sort((a, b) => a.week.localeCompare(b.week));
  let cum1 = 0;
  let cum2 = 0;
  const series = sortedWeeks.map((item) => {
    cum1 += item.p1;
    cum2 += item.p2;
    return { week: item.week, p1: Number(cum1.toFixed(2)), p2: Number(cum2.toFixed(2)) };
  });

  // Reactions for shared strategies
  const txIds = extraTxs.map((t) => t.id);
  const reactionMap = new Map();
  if (txIds.length > 0) {
    const placeholders = txIds.map(() => '?').join(',');
    const reactionRows = db
      .prepare(
        `SELECT transaction_id, emoji, user_id FROM reactions WHERE transaction_id IN (${placeholders})`
      )
      .all(...txIds);
    for (const r of reactionRows) {
      if (!reactionMap.has(r.transaction_id)) reactionMap.set(r.transaction_id, []);
      reactionMap.get(r.transaction_id).push(r);
    }
  }

  const strategies = extraTxs
    .filter((t) => t.share_in_duel === 1 || t.user_id === currentUserId)
    .map((t) => {
      const rxs = reactionMap.get(t.id) || [];
      const counts = {};
      const mine = [];
      for (const r of rxs) {
        counts[r.emoji] = (counts[r.emoji] || 0) + 1;
        if (r.user_id === currentUserId) mine.push(r.emoji);
      }
      return {
        id: t.id,
        userId: t.user_id,
        isMe: t.user_id === currentUserId,
        side: t.user_id === duel.player1_id ? 'p1' : 'p2',
        displayName: t.display_name,
        username: t.username,
        amount: Number(t.amount.toFixed(2)),
        title: t.title,
        category: t.category,
        breakdown: t.breakdown,
        txDate: t.tx_date,
        reactions: counts,
        myReactions: mine,
      };
    });

  const combinedExtra = Number((p1Total + p2Total).toFixed(2));
  const p1Pct = combinedExtra > 0 ? Number(((p1Total / combinedExtra) * 100).toFixed(1)) : 50;
  const p2Pct = combinedExtra > 0 ? Number((100 - p1Pct).toFixed(1)) : 50;

  const isPlayer1 = currentUserId === duel.player1_id;
  const meTotal = isPlayer1 ? p1Total : p2Total;
  const rivalTotal = isPlayer1 ? p2Total : p1Total;
  const diff = Number((meTotal - rivalTotal).toFixed(2));

  let motivationHeadline = '';
  let motivationSub = '';
  if (!p2) {
    motivationHeadline = 'ESPERANDO A TU RIVAL EN LA ARENA';
    motivationSub = `Comparte el ID ${duel.code} con tu compañero. Ya puedes sumar ingresos extra para tomar ventaja.`;
  } else if (meTotal === 0 && rivalTotal === 0) {
    motivationHeadline = 'ROUND 2027 INICIADO · MARCADOR 0 - 0';
    motivationSub = 'El primero en registrar un ingreso extra fuera del 9-5 toma la corona.';
  } else if (diff > 0) {
    motivationHeadline = `VAS GANANDO POR ${duel.currency_symbol}${Math.abs(diff).toLocaleString('en-US')}`;
    motivationSub = 'No bajes el ritmo: cada domingo tu compañero buscará remontarte.';
  } else if (diff < 0) {
    motivationHeadline = `ESTÁS A ${duel.currency_symbol}${Math.abs(diff).toLocaleString('en-US')} DE EMPATAR`;
    motivationSub = 'Aunque vayas 2.º, igual estás ganando dinero extra y experiencia real. ¡A remontar!';
  } else {
    motivationHeadline = 'EMPATE TÉCNICO EN LA ARENA';
    motivationSub = 'El próximo ingreso extra decide quién lidera esta semana.';
  }

  return {
    id: duel.id,
    code: duel.code,
    title: duel.title,
    currency: duel.currency,
    currencySymbol: duel.currency_symbol,
    yearlyGoal: duel.yearly_goal,
    stake: duel.stake,
    year: duel.year,
    status: duel.status,
    currentWeek: getCurrentWeekNumber(),
    mySide: isPlayer1 ? 'p1' : 'p2',
    combinedExtra,
    goalProgressPct: Math.min(100, Number(((combinedExtra / Math.max(duel.yearly_goal, 1)) * 100).toFixed(1))),
    motivationHeadline,
    motivationSub,
    player1: {
      id: p1.id,
      username: p1.username,
      displayName: p1.display_name,
      dailyMantra: p1.daily_mantra,
      extraTotal: Number(p1Total.toFixed(2)),
      extraCount: p1Count,
      pct: p1Pct,
      activeWeeks: computeStreakDays(p1.id),
      isMe: p1.id === currentUserId,
    },
    player2: p2
      ? {
          id: p2.id,
          username: p2.username,
          displayName: p2.display_name,
          dailyMantra: p2.daily_mantra,
          extraTotal: Number(p2Total.toFixed(2)),
          extraCount: p2Count,
          pct: p2Pct,
          activeWeeks: computeStreakDays(p2.id),
          isMe: p2.id === currentUserId,
        }
      : null,
    series,
    strategies: strategies.slice(0, 50),
  };
}

// ============================================================
// AUTH ROUTES
// ============================================================
app.post('/api/auth/register', (req, res) => {
  try {
    const rawUsername = String(req.body.username || '').trim().toLowerCase();
    const displayName = String(req.body.displayName || '').trim();
    const password = String(req.body.password || '');
    const baseSalaryMonthly = Number(req.body.baseSalaryMonthly || 0);

    if (!/^[a-z0-9_.-]{3,24}$/.test(rawUsername)) {
      return res
        .status(400)
        .json({ error: 'El usuario debe tener entre 3 y 24 caracteres (letras, números, . _ -).' });
    }
    if (displayName.length < 2 || displayName.length > 32) {
      return res.status(400).json({ error: 'Ingresa un nombre visible de entre 2 y 32 caracteres.' });
    }
    const pwdError = validatePasswordStrength(password);
    if (pwdError) {
      return res.status(400).json({ error: pwdError });
    }

    const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(rawUsername);
    if (existing) {
      return res.status(409).json({ error: 'Ese nombre de usuario ya está en uso. Prueba con otro.' });
    }

    const passwordHash = hashPassword(password);
    const result = db
      .prepare(
        `INSERT INTO users (username, display_name, password_hash, base_salary_monthly)
         VALUES (?, ?, ?, ?)`
      )
      .run(rawUsername, displayName, passwordHash, Number.isFinite(baseSalaryMonthly) && baseSalaryMonthly >= 0 ? baseSalaryMonthly : 0);

    const userId = Number(result.lastInsertRowid);
    const { token } = createSession(userId);
    setSessionCookie(res, token);

    return res.status(201).json({
      user: {
        id: userId,
        username: rawUsername,
        displayName,
        baseSalaryMonthly: Number.isFinite(baseSalaryMonthly) ? baseSalaryMonthly : 0,
        dailyMantra: 'Cada dólar extra cuenta. El 9-5 no suma.',
      },
      duel: null,
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Error al crear la cuenta.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const rawUsername = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const rateKey = `${req.ip}:${rawUsername}`;

    if (checkAuthRateLimit(rateKey).blocked) {
      return res
        .status(429)
        .json({ error: 'Demasiados intentos fallidos. Espera 15 minutos antes de reintentar.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(rawUsername);
    if (!user || !verifyPassword(password, user.password_hash)) {
      recordAuthFailure(rateKey);
      return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    }

    clearAuthFailures(rateKey);
    const { token } = createSession(user.id);
    setSessionCookie(res, token);
    const duel = getActiveDuelForUser(user.id);

    return res.json({
      user: {
        id: user.id,
        username: user.username,
        displayName: user.display_name,
        baseSalaryMonthly: user.base_salary_monthly,
        dailyMantra: user.daily_mantra,
      },
      duel: buildDuelPayload(duel, user.id),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Error al iniciar sesión.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const user = getUserFromRequest(req);
  if (user?.sessionToken) {
    deleteSession(user.sessionToken);
  }
  clearSessionCookie(res);
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.json({ user: null, duel: null });
  const duel = getActiveDuelForUser(user.id);
  return res.json({
    user: {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      baseSalaryMonthly: user.baseSalaryMonthly,
      dailyMantra: user.dailyMantra,
    },
    duel: buildDuelPayload(duel, user.id),
  });
});

app.put('/api/user/profile', requireAuth, (req, res) => {
  const displayName = String(req.body.displayName ?? req.user.displayName).trim();
  const baseSalaryMonthly = Number(req.body.baseSalaryMonthly ?? req.user.baseSalaryMonthly);
  const dailyMantra = String(req.body.dailyMantra ?? req.user.dailyMantra).trim().slice(0, 140);

  if (displayName.length < 2 || displayName.length > 32) {
    return res.status(400).json({ error: 'El nombre debe tener entre 2 y 32 caracteres.' });
  }
  if (!Number.isFinite(baseSalaryMonthly) || baseSalaryMonthly < 0) {
    return res.status(400).json({ error: 'El sueldo base mensual no es válido.' });
  }

  db.prepare(
    'UPDATE users SET display_name = ?, base_salary_monthly = ?, daily_mantra = ? WHERE id = ?'
  ).run(displayName, baseSalaryMonthly, dailyMantra, req.user.id);

  const duel = getActiveDuelForUser(req.user.id);
  if (duel) broadcastDuelUpdate(duel.id, 'update', { reason: 'profile' });

  return res.json({
    user: {
      id: req.user.id,
      username: req.user.username,
      displayName,
      baseSalaryMonthly,
      dailyMantra,
    },
  });
});

// ============================================================
// DUEL ROUTES
// ============================================================
app.post('/api/duels', requireAuth, (req, res) => {
  try {
    const existing = getActiveDuelForUser(req.user.id);
    if (existing) {
      return res.status(400).json({ error: 'Ya participas en un duelo activo.', duel: buildDuelPayload(existing, req.user.id) });
    }

    const title = String(req.body.title || 'TÚ VS TU BRO 2027').trim().slice(0, 60) || 'TÚ VS TU BRO 2027';
    const currency = String(req.body.currency || 'USD').toUpperCase();
    const currencySymbol = CURRENCY_MAP[currency] || '$';
    const yearlyGoal = Number(req.body.yearlyGoal || 20800);
    const stake = String(req.body.stake || '').trim().slice(0, 120);

    let code = generateDuelCode();
    while (db.prepare('SELECT id FROM duels WHERE code = ?').get(code)) {
      code = generateDuelCode();
    }

    const result = db
      .prepare(
        `INSERT INTO duels (code, title, currency, currency_symbol, yearly_goal, stake, year, player1_id, status)
         VALUES (?, ?, ?, ?, ?, ?, 2027, ?, 'waiting')`
      )
      .run(
        code,
        title,
        CURRENCY_MAP[currency] ? currency : 'USD',
        currencySymbol,
        Number.isFinite(yearlyGoal) && yearlyGoal > 0 ? yearlyGoal : 20800,
        stake,
        req.user.id
      );

    const duelId = Number(result.lastInsertRowid);
    // Attach any pre-existing extra transactions of player1 to this duel
    db.prepare("UPDATE transactions SET duel_id = ? WHERE user_id = ? AND duel_id IS NULL").run(
      duelId,
      req.user.id
    );

    const duel = db.prepare('SELECT * FROM duels WHERE id = ?').get(duelId);
    return res.status(201).json({ duel: buildDuelPayload(duel, req.user.id) });
  } catch (err) {
    console.error('Create duel error:', err);
    return res.status(500).json({ error: 'No se pudo crear el duelo.' });
  }
});

app.post('/api/duels/join', requireAuth, (req, res) => {
  try {
    const existing = getActiveDuelForUser(req.user.id);
    if (existing) {
      return res.status(400).json({ error: 'Ya estás dentro de un duelo activo.' });
    }

    const code = String(req.body.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'Ingresa el ID del duelo.' });
    }

    const duel = db.prepare('SELECT * FROM duels WHERE code = ?').get(code);
    if (!duel) {
      return res.status(404).json({ error: `No existe ningún duelo con el ID "${code}". Verifica con tu compañero.` });
    }
    if (duel.player1_id === req.user.id) {
      return res.status(400).json({ error: 'No puedes unirte a tu propio duelo como rival.' });
    }
    if (duel.player2_id) {
      return res.status(409).json({ error: 'Este duelo ya tiene 2 jugadores activos.' });
    }

    db.prepare("UPDATE duels SET player2_id = ?, status = 'active' WHERE id = ?").run(
      req.user.id,
      duel.id
    );
    db.prepare("UPDATE transactions SET duel_id = ? WHERE user_id = ? AND duel_id IS NULL").run(
      duel.id,
      req.user.id
    );

    const updated = db.prepare('SELECT * FROM duels WHERE id = ?').get(duel.id);
    broadcastDuelUpdate(duel.id, 'update', { reason: 'joined' });

    return res.json({ duel: buildDuelPayload(updated, req.user.id) });
  } catch (err) {
    console.error('Join duel error:', err);
    return res.status(500).json({ error: 'No se pudo unir al duelo.' });
  }
});

app.get('/api/duels/active', requireAuth, (req, res) => {
  const duel = getActiveDuelForUser(req.user.id);
  return res.json({ duel: buildDuelPayload(duel, req.user.id) });
});

app.put('/api/duels/active', requireAuth, (req, res) => {
  const duel = getActiveDuelForUser(req.user.id);
  if (!duel) return res.status(404).json({ error: 'No tienes un duelo activo.' });

  const title = String(req.body.title ?? duel.title).trim().slice(0, 60) || duel.title;
  const yearlyGoal = Number(req.body.yearlyGoal ?? duel.yearly_goal);
  const stake = String(req.body.stake ?? duel.stake).trim().slice(0, 120);

  db.prepare('UPDATE duels SET title = ?, yearly_goal = ?, stake = ? WHERE id = ?').run(
    title,
    Number.isFinite(yearlyGoal) && yearlyGoal > 0 ? yearlyGoal : duel.yearly_goal,
    stake,
    duel.id
  );

  const updated = db.prepare('SELECT * FROM duels WHERE id = ?').get(duel.id);
  broadcastDuelUpdate(duel.id, 'update', { reason: 'duel_settings' });
  return res.json({ duel: buildDuelPayload(updated, req.user.id) });
});

app.get('/api/duels/stream', requireAuth, (req, res) => {
  const duel = getActiveDuelForUser(req.user.id);
  if (!duel) return res.status(404).end();

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ duelId: duel.id })}\n\n`);

  subscribeDuel(duel.id, res);
  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribeDuel(duel.id, res);
  });
});

app.post('/api/duels/strategies/:txId/react', requireAuth, (req, res) => {
  const txId = Number(req.params.txId);
  const emoji = String(req.body.emoji || '').trim();
  if (!['🔥', '💡', '💰', '⚡'].includes(emoji)) {
    return res.status(400).json({ error: 'Reacción no válida.' });
  }

  const duel = getActiveDuelForUser(req.user.id);
  if (!duel) return res.status(404).json({ error: 'No tienes duelo activo.' });

  const tx = db
    .prepare("SELECT id, duel_id FROM transactions WHERE id = ? AND duel_id = ? AND type = 'extra'")
    .get(txId, duel.id);
  if (!tx) return res.status(404).json({ error: 'Movimiento no encontrado en tu duelo.' });

  const existing = db
    .prepare('SELECT id FROM reactions WHERE transaction_id = ? AND user_id = ? AND emoji = ?')
    .get(txId, req.user.id, emoji);

  if (existing) {
    db.prepare('DELETE FROM reactions WHERE id = ?').run(existing.id);
  } else {
    db.prepare('INSERT INTO reactions (transaction_id, user_id, emoji) VALUES (?, ?, ?)').run(
      txId,
      req.user.id,
      emoji
    );
  }

  broadcastDuelUpdate(duel.id, 'update', { reason: 'reaction' });
  return res.json({ duel: buildDuelPayload(duel, req.user.id) });
});

// ============================================================
// PERSONAL FINANCE & TRANSACTIONS ROUTES
// ============================================================
app.get('/api/finance/summary', requireAuth, (req, res) => {
  const txs = db
    .prepare(
      `SELECT id, type, amount, title, category, breakdown, paid_from, share_in_duel, tx_date, created_at
       FROM transactions
       WHERE user_id = ?
       ORDER BY tx_date DESC, id DESC`
    )
    .all(req.user.id);

  let totalBase = 0;
  let totalExtra = 0;
  let totalExpense = 0;
  let expenseFromBase = 0;
  let expenseFromExtra = 0;
  const expenseByCategory = {};
  const extraByCategory = {};

  for (const t of txs) {
    if (t.type === 'base') {
      totalBase += t.amount;
    } else if (t.type === 'extra') {
      totalExtra += t.amount;
      extraByCategory[t.category] = (extraByCategory[t.category] || 0) + t.amount;
    } else if (t.type === 'expense') {
      totalExpense += t.amount;
      expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
      if (t.paid_from === 'extra') expenseFromExtra += t.amount;
      else expenseFromBase += t.amount;
    }
  }

  const totalIncome = totalBase + totalExtra;
  const netBalance = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Number(((netBalance / totalIncome) * 100).toFixed(1)) : 0;

  const expenseBreakdown = Object.entries(expenseByCategory)
    .map(([category, amount]) => ({
      category,
      amount: Number(amount.toFixed(2)),
      pct: totalExpense > 0 ? Number(((amount / totalExpense) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const extraBreakdown = Object.entries(extraByCategory)
    .map(([category, amount]) => ({
      category,
      amount: Number(amount.toFixed(2)),
      pct: totalExtra > 0 ? Number(((amount / totalExtra) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return res.json({
    summary: {
      baseSalaryMonthly: req.user.baseSalaryMonthly,
      totalBase: Number(totalBase.toFixed(2)),
      totalExtra: Number(totalExtra.toFixed(2)),
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpense: Number(totalExpense.toFixed(2)),
      expenseFromBase: Number(expenseFromBase.toFixed(2)),
      expenseFromExtra: Number(expenseFromExtra.toFixed(2)),
      netBalance: Number(netBalance.toFixed(2)),
      savingsRate,
      expenseBreakdown,
      extraBreakdown,
    },
    transactions: txs.map((t) => ({
      id: t.id,
      type: t.type,
      amount: Number(t.amount.toFixed(2)),
      title: t.title,
      category: t.category,
      breakdown: t.breakdown,
      paidFrom: t.paid_from,
      shareInDuel: Boolean(t.share_in_duel),
      txDate: t.tx_date,
      createdAt: t.created_at,
    })),
  });
});

app.post('/api/transactions', requireAuth, (req, res) => {
  try {
    const type = String(req.body.type || '');
    const amount = Number(req.body.amount);
    const title = String(req.body.title || '').trim().slice(0, 80);
    const category = String(req.body.category || 'Otros').trim().slice(0, 40);
    const breakdown = String(req.body.breakdown || '').trim().slice(0, 400);
    const paidFrom = ['base', 'extra', 'mixed'].includes(req.body.paidFrom) ? req.body.paidFrom : 'base';
    const shareInDuel = req.body.shareInDuel === false ? 0 : 1;
    const txDate = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.txDate || ''))
      ? String(req.body.txDate)
      : new Date().toISOString().slice(0, 10);

    if (!['extra', 'base', 'expense'].includes(type)) {
      return res.status(400).json({ error: 'Tipo de movimiento no válido.' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'El monto debe ser mayor a 0.' });
    }
    if (!title) {
      return res.status(400).json({ error: 'Agrega un concepto o título para este registro.' });
    }
    if (type === 'extra' && breakdown.length < 3) {
      return res.status(400).json({ error: 'Explica brevemente cómo te ganaste este ingreso extra.' });
    }
    if (type === 'expense' && breakdown.length < 2) {
      return res.status(400).json({ error: 'Indica en qué te lo gastaste para llevar un buen control.' });
    }

    const duel = getActiveDuelForUser(req.user.id);
    const duelId = duel ? duel.id : null;

    const result = db
      .prepare(
        `INSERT INTO transactions (user_id, duel_id, type, amount, title, category, breakdown, paid_from, share_in_duel, tx_date)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        duelId,
        type,
        Number(amount.toFixed(2)),
        title,
        category,
        breakdown,
        paidFrom,
        type === 'extra' ? shareInDuel : 0,
        txDate
      );

    if (duel && type === 'extra') {
      broadcastDuelUpdate(duel.id, 'update', { reason: 'new_extra', userId: req.user.id });
    }

    return res.status(201).json({
      id: Number(result.lastInsertRowid),
      duel: duel ? buildDuelPayload(duel, req.user.id) : null,
    });
  } catch (err) {
    console.error('Create transaction error:', err);
    return res.status(500).json({ error: 'No se pudo guardar el movimiento.' });
  }
});

app.delete('/api/transactions/:id', requireAuth, (req, res) => {
  const id = Number(req.params.id);
  const tx = db
    .prepare('SELECT id, user_id, duel_id, type FROM transactions WHERE id = ? AND user_id = ?')
    .get(id, req.user.id);
  if (!tx) {
    return res.status(404).json({ error: 'Movimiento no encontrado.' });
  }

  db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  if (tx.duel_id && tx.type === 'extra') {
    broadcastDuelUpdate(tx.duel_id, 'update', { reason: 'delete_extra' });
  }
  const duel = getActiveDuelForUser(req.user.id);
  return res.json({ ok: true, duel: duel ? buildDuelPayload(duel, req.user.id) : null });
});

// ============================================================
// STATIC SPA FALLBACK (PRODUCTION / SINGLE-COMMAND RUN)
// ============================================================
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, () => {
  console.log(`DUELO 2027 server running on http://localhost:${PORT}`);
});
