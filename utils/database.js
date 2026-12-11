import * as SQLite from 'expo-sqlite';

const DB_NAME = 'budget.db';

let _db = null;

// Get or create the database connection (singleton)
export function getDatabase() {
  if (!_db) {
    try {
      _db = SQLite.openDatabaseSync(DB_NAME);
      // Enable WAL for better read/write concurrency
      _db.execSync('PRAGMA journal_mode = WAL;');
      _db.execSync('PRAGMA auto_vacuum = INCREMENTAL;');
      _db.execSync('PRAGMA cache_size = -2000;'); // ~2MB cache
      initTables();
    } catch (error) {
      console.error("Error initializing database:", error);
      // If critical failure, _db remains null and app might need recovery logic, 
      // but preventing the crash allows UI to at least render an error screen if needed (not implemented here yet).
    }
  }
  return _db;
}

// Create tables and indexes on first launch
function initTables() {
  _db.execSync(`
    CREATE TABLE IF NOT EXISTS expenses (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT,
      date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      category TEXT PRIMARY KEY NOT NULL,
      amount REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      key TEXT PRIMARY KEY NOT NULL,
      label TEXT NOT NULL,
      emoji TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      builtIn INTEGER NOT NULL DEFAULT 0
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);

    CREATE TABLE IF NOT EXISTS income (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT,
      date TEXT NOT NULL,
      recurring INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS recurring_expenses (
      id TEXT PRIMARY KEY NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      note TEXT,
      day_of_month INTEGER NOT NULL DEFAULT 1,
      last_logged TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_income_date ON income(date);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS savings_goals (
      id TEXT PRIMARY KEY NOT NULL,
      title TEXT NOT NULL,
      target_amount REAL NOT NULL,
      saved_amount REAL NOT NULL DEFAULT 0,
      emoji TEXT NOT NULL DEFAULT '🎯',
      created_at TEXT NOT NULL,
      completed INTEGER NOT NULL DEFAULT 0
    );
  `);

  // Seed default currency setting
  try {
    const existing = _db.getFirstSync("SELECT value FROM settings WHERE key='currency'");
    if (!existing) {
      _db.runSync("INSERT INTO settings (key, value) VALUES ('currency', 'PHP')", []);
    }
  } catch (_) {}

  // Migrate: add recurring column to expenses if it doesn't exist yet
  try {
    _db.execSync('ALTER TABLE expenses ADD COLUMN recurring INTEGER NOT NULL DEFAULT 0;');
  } catch (_) {
    // Column already exists — ignore
  }

  // Seed default categories if table is empty
  const count = _db.getFirstSync('SELECT COUNT(*) as cnt FROM categories');
  if (count.cnt === 0) {
    const defaults = [
      ['food', 'Food', '🍽️', 1, 1],
      ['grocery', 'Grocery', '🛒', 1, 1],
      ['rent', 'Rent', '🏠', 1, 1],
      ['bills', 'Bills', '📄', 1, 1],
      ['fare', 'Fare', '🚕', 1, 1],
      ['other', 'Other', '💸', 1, 1],
    ];
    const stmt = _db.prepareSync(
      'INSERT INTO categories (key, label, emoji, active, builtIn) VALUES (?, ?, ?, ?, ?)'
    );
    try {
      for (const row of defaults) {
        stmt.executeSync(row);
      }
    } finally {
      stmt.finalizeSync();
    }

    // Seed initial sample budgets only on first launch
    const budgetCount = _db.getFirstSync('SELECT COUNT(*) as cnt FROM budgets');
    if (budgetCount.cnt === 0) {
      _db.runSync('INSERT OR IGNORE INTO budgets (category, amount) VALUES (?, ?)', ['food', 200]);
      _db.runSync('INSERT OR IGNORE INTO budgets (category, amount) VALUES (?, ?)', ['grocery', 300]);
    }
  }
}
