import { getDatabase } from './database';

// ─── Expenses ────────────────────────────────────────────────

/** Insert a single expense row. */
export const addExpense = (expense) => {
  try {
    const db = getDatabase();
    db.runSync(
      'INSERT INTO expenses (id, category, amount, note, date) VALUES (?, ?, ?, ?, ?)',
      [expense.id, expense.category, expense.amount, expense.note, expense.date]
    );
  } catch (e) {
    console.error('Error adding expense', e);
  }
};

/** Return all expenses, newest first. */
export const loadExpenses = () => {
  try {
    const db = getDatabase();
    return db.getAllSync('SELECT * FROM expenses ORDER BY date DESC');
  } catch (e) {
    console.error('Error loading expenses', e);
    return [];
  }
};

/** Delete a single expense by id. */
export const deleteExpenseById = (id) => {
  try {
    const db = getDatabase();
    db.runSync('DELETE FROM expenses WHERE id = ?', [id]);
  } catch (e) {
    console.error('Error deleting expense', e);
  }
};

// ─── Budgets ─────────────────────────────────────────────────

/** Save the entire budgets object (upserts each category). */
export const saveBudgets = (budgets) => {
  try {
    const db = getDatabase();
    const stmt = db.prepareSync(
      'INSERT OR REPLACE INTO budgets (category, amount) VALUES (?, ?)'
    );
    try {
      for (const [cat, amt] of Object.entries(budgets)) {
        stmt.executeSync([cat, parseFloat(amt) || 0]);
      }
    } finally {
      stmt.finalizeSync();
    }
  } catch (e) {
    console.error('Error saving budgets', e);
  }
};

/** Load all budget limits as { category: amount } object. */
export const loadBudgets = () => {
  try {
    const db = getDatabase();
    const rows = db.getAllSync('SELECT * FROM budgets');
    const obj = {};
    for (const row of rows) {
      obj[row.category] = row.amount;
    }
    return Object.keys(obj).length > 0 ? obj : { food: 200, grocery: 300 };
  } catch (e) {
    console.error('Error loading budgets', e);
    return {};
  }
};

// ─── Categories ──────────────────────────────────────────────

export const DEFAULT_CATEGORIES = [
  { key: 'food', label: 'Food', emoji: '🍽️', active: true, builtIn: true },
  { key: 'grocery', label: 'Grocery', emoji: '🛒', active: true, builtIn: true },
  { key: 'rent', label: 'Rent', emoji: '🏠', active: true, builtIn: true },
  { key: 'bills', label: 'Bills', emoji: '📄', active: true, builtIn: true },
  { key: 'fare', label: 'Fare', emoji: '🚕', active: true, builtIn: true },
  { key: 'other', label: 'Other', emoji: '💸', active: true, builtIn: true },
];

/** Replace all categories in the database with the given array. */
export const saveCategories = (categories) => {
  try {
    const db = getDatabase();
    db.runSync('DELETE FROM categories');
    const stmt = db.prepareSync(
      'INSERT INTO categories (key, label, emoji, active, builtIn) VALUES (?, ?, ?, ?, ?)'
    );
    try {
      for (const cat of categories) {
        stmt.executeSync([cat.key, cat.label, cat.emoji, cat.active ? 1 : 0, cat.builtIn ? 1 : 0]);
      }
    } finally {
      stmt.finalizeSync();
    }
  } catch (e) {
    console.error('Error saving categories', e);
  }
};

/** Load all categories. Returns array with boolean active/builtIn fields. */
export const loadCategories = () => {
  try {
    const db = getDatabase();
    const rows = db.getAllSync('SELECT * FROM categories');
    if (rows.length === 0) return DEFAULT_CATEGORIES;
    return rows.map(r => ({
      key: r.key,
      label: r.label,
      emoji: r.emoji,
      active: r.active === 1,
      builtIn: r.builtIn === 1,
    }));
  } catch (e) {
    console.error('Error loading categories', e);
    return DEFAULT_CATEGORIES;
  }
};
