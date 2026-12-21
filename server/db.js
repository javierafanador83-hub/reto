import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, '..', 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.DB_PATH || path.join(dataDir, 'duelo2027.db');
const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    base_salary_monthly REAL NOT NULL DEFAULT 0,
    daily_mantra TEXT NOT NULL DEFAULT 'Cada dólar extra cuenta. El 9-5 no suma.',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    expires_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS duels (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL DEFAULT 'TÚ VS TU BRO 2027',
    currency TEXT NOT NULL DEFAULT 'USD',
    currency_symbol TEXT NOT NULL DEFAULT '$',
    yearly_goal REAL NOT NULL DEFAULT 20800,
    stake TEXT NOT NULL DEFAULT '',
    year INTEGER NOT NULL DEFAULT 2027,
    player1_id INTEGER NOT NULL,
    player2_id INTEGER,
    status TEXT NOT NULL DEFAULT 'waiting',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (player1_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (player2_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    duel_id INTEGER,
    type TEXT NOT NULL CHECK(type IN ('extra', 'base', 'expense')),
    amount REAL NOT NULL CHECK(amount > 0),
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    breakdown TEXT NOT NULL DEFAULT '',
    paid_from TEXT NOT NULL DEFAULT 'base' CHECK(paid_from IN ('base', 'extra', 'mixed')),
    share_in_duel INTEGER NOT NULL DEFAULT 1,
    tx_date TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (duel_id) REFERENCES duels(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS reactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    emoji TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(transaction_id, user_id, emoji),
    FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_tx_user_type ON transactions(user_id, type);
  CREATE INDEX IF NOT EXISTS idx_tx_duel ON transactions(duel_id, type);
  CREATE INDEX IF NOT EXISTS idx_duels_players ON duels(player1_id, player2_id);
`);

export default db;
