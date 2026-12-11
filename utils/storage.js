import { getDatabase } from './database';

// ─── Expenses ────────────────────────────────────────────────

/** Insert a single expense row. */
export const addExpense = (expense) => {
  try {
    const db = getDatabase();
    if (!db) return;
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
    if (!db) return [];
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
    if (!db) return;
    db.runSync('DELETE FROM expenses WHERE id = ?', [id]);
  } catch (e) {
    console.error('Error deleting expense', e);
  }
};

// ─── Budgets ─────────────────────────────────────────────────

/** Save a single category budget limit. */
export const saveBudgetCategory = (category, amount) => {
  try {
    const db = getDatabase();
    if (!db) return;
    const numeric = parseFloat(amount);
    const safeAmount = Number.isFinite(numeric) && numeric >= 0 ? numeric : 0;
    db.runSync(
      'INSERT OR REPLACE INTO budgets (category, amount) VALUES (?, ?)',
      [category, safeAmount]
    );
  } catch (e) {
    console.error('Error saving budget category', e);
  }
};

/** Delete a category's budget row. */
export const deleteBudgetByCategory = (category) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync('DELETE FROM budgets WHERE category = ?', [category]);
  } catch (e) {
    console.error('Error deleting budget category', e);
  }
};

/** Save the entire budgets object (upserts each category). */
export const saveBudgets = (budgets) => {
  try {
    const db = getDatabase();
    if (!db) return;
    const stmt = db.prepareSync(
      'INSERT OR REPLACE INTO budgets (category, amount) VALUES (?, ?)'
    );
    try {
      for (const [cat, amt] of Object.entries(budgets)) {
        const numeric = parseFloat(amt);
        stmt.executeSync([cat, Number.isFinite(numeric) && numeric >= 0 ? numeric : 0]);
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
    if (!db) return {};
    const rows = db.getAllSync('SELECT * FROM budgets');
    const obj = {};
    for (const row of rows) {
      obj[row.category] = row.amount;
    }
    return obj;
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

/** Replace all categories in the database with the given array atomically. */
export const saveCategories = (categories) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.withTransactionSync(() => {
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
    });
  } catch (e) {
    console.error('Error saving categories', e);
  }
};

/** Load all categories. Returns array with boolean active/builtIn fields. */
export const loadCategories = () => {
  try {
    const db = getDatabase();
    if (!db) return DEFAULT_CATEGORIES;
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

/** Resolve display label and emoji for a category key. */
export const getCategoryMeta = (catKey, categories = []) => {
  const normalized = (catKey || '').toLowerCase();
  const found =
    categories.find(c => c.key === normalized) ||
    DEFAULT_CATEGORIES.find(c => c.key === normalized);
  if (found) {
    return { label: found.label, emoji: found.emoji };
  }
  return { label: catKey || 'Other', emoji: '💰' };
};

// --- Income ---

export const addIncome = (income) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync(
      'INSERT INTO income (id, category, amount, note, date, recurring) VALUES (?, ?, ?, ?, ?, ?)',
      [income.id, income.category, income.amount, income.note, income.date, income.recurring ? 1 : 0]
    );
  } catch (e) {
    console.error('Error adding income', e);
  }
};

export const loadIncome = () => {
  try {
    const db = getDatabase();
    if (!db) return [];
    return db.getAllSync('SELECT * FROM income ORDER BY date DESC');
  } catch (e) {
    console.error('Error loading income', e);
    return [];
  }
};

export const deleteIncomeById = (id) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync('DELETE FROM income WHERE id = ?', [id]);
  } catch (e) {
    console.error('Error deleting income', e);
  }
};

export const updateIncomeById = (id, fields) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync(
      'UPDATE income SET category=?, amount=?, note=?, recurring=? WHERE id=?',
      [fields.category, fields.amount, fields.note, fields.recurring ? 1 : 0, id]
    );
  } catch (e) {
    console.error('Error updating income', e);
  }
};

// --- Recurring Expenses ---

export const addRecurringExpense = (item) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync(
      'INSERT INTO recurring_expenses (id, category, amount, note, day_of_month, last_logged) VALUES (?, ?, ?, ?, ?, ?)',
      [item.id, item.category, item.amount, item.note, item.day_of_month, item.last_logged || null]
    );
  } catch (e) {
    console.error('Error adding recurring expense', e);
  }
};

export const loadRecurringExpenses = () => {
  try {
    const db = getDatabase();
    if (!db) return [];
    return db.getAllSync('SELECT * FROM recurring_expenses');
  } catch (e) {
    console.error('Error loading recurring expenses', e);
    return [];
  }
};

export const updateRecurringLastLogged = (id, dateStr) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync('UPDATE recurring_expenses SET last_logged=? WHERE id=?', [dateStr, id]);
  } catch (e) {
    console.error('Error updating recurring last_logged', e);
  }
};

export const deleteRecurringExpense = (id) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync('DELETE FROM recurring_expenses WHERE id=?', [id]);
  } catch (e) {
    console.error('Error deleting recurring expense', e);
  }
};

// --- Settings ---

export const getSetting = (key, defaultValue = '') => {
  try {
    const db = getDatabase();
    if (!db) return defaultValue;
    const row = db.getFirstSync('SELECT value FROM settings WHERE key=?', [key]);
    return row ? row.value : defaultValue;
  } catch (e) {
    console.error('Error getting setting', e);
    return defaultValue;
  }
};

export const setSetting = (key, value) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
  } catch (e) {
    console.error('Error saving setting', e);
  }
};

// --- Savings Goals ---

export const addGoal = (goal) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync(
      'INSERT INTO savings_goals (id, title, target_amount, saved_amount, emoji, created_at, completed) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [goal.id, goal.title, goal.target_amount, goal.saved_amount ?? 0, goal.emoji ?? '🎯', goal.created_at, 0]
    );
  } catch (e) {
    console.error('Error adding goal', e);
  }
};

export const loadGoals = () => {
  try {
    const db = getDatabase();
    if (!db) return [];
    return db.getAllSync('SELECT * FROM savings_goals ORDER BY created_at DESC');
  } catch (e) {
    console.error('Error loading goals', e);
    return [];
  }
};

export const updateGoalSaved = (id, saved_amount) => {
  try {
    const db = getDatabase();
    if (!db) return;
    const completed = saved_amount >= 0 ? 0 : 0; // will compute below
    const goal = db.getFirstSync('SELECT target_amount FROM savings_goals WHERE id=?', [id]);
    const isCompleted = goal && saved_amount >= goal.target_amount ? 1 : 0;
    db.runSync(
      'UPDATE savings_goals SET saved_amount=?, completed=? WHERE id=?',
      [saved_amount, isCompleted, id]
    );
  } catch (e) {
    console.error('Error updating goal', e);
  }
};

export const deleteGoal = (id) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync('DELETE FROM savings_goals WHERE id=?', [id]);
  } catch (e) {
    console.error('Error deleting goal', e);
  }
};

// Update expense by id
export const updateExpenseById = (id, fields) => {
  try {
    const db = getDatabase();
    if (!db) return;
    db.runSync(
      'UPDATE expenses SET category=?, amount=?, note=?, recurring=? WHERE id=?',
      [fields.category, fields.amount, fields.note, fields.recurring ? 1 : 0, id]
    );
  } catch (e) {
    console.error('Error updating expense', e);
  }
};

// Process recurring expenses — call on app start
// Auto-logs any recurring expense whose day_of_month has passed this month and hasn't been logged yet
export const processRecurringExpenses = () => {
  try {
    const db = getDatabase();
    if (!db) return [];
    const recurring = db.getAllSync('SELECT * FROM recurring_expenses');
    const now = new Date();
    const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const logged = [];
    for (const item of recurring) {
      const alreadyLogged = item.last_logged && item.last_logged.startsWith(thisMonth);
      const dayPassed = now.getDate() >= item.day_of_month;
      if (!alreadyLogged && dayPassed) {
        const date = new Date(now.getFullYear(), now.getMonth(), item.day_of_month).toISOString();
        const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        db.runSync(
          'INSERT INTO expenses (id, category, amount, note, date, recurring) VALUES (?, ?, ?, ?, ?, ?)',
          [id, item.category, item.amount, item.note, date, 1]
        );
        db.runSync('UPDATE recurring_expenses SET last_logged=? WHERE id=?', [thisMonth, item.id]);
        logged.push({ ...item, id });
      }
    }
    return logged;
  } catch (e) {
    console.error('Error processing recurring expenses', e);
    return [];
  }
};
