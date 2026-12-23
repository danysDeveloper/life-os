import * as SQLite from 'expo-sqlite';

const SCHEMA_V1 = `
CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  notes TEXT,
  due_date TEXT,
  priority INTEGER NOT NULL DEFAULT 0,
  done INTEGER NOT NULL DEFAULT 0,
  done_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS habits (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  target_per_week INTEGER NOT NULL DEFAULT 7,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS habit_logs (
  habit_id TEXT NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  PRIMARY KEY (habit_id, date)
);

CREATE TABLE IF NOT EXISTS focus_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  status TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT NOT NULL,
  planned_seconds INTEGER NOT NULL,
  completed_seconds INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_due ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_focus_started ON focus_sessions(started_at);
`;

const SCHEMA_V2 = (inboxCreatedAt: string) => `
CREATE TABLE IF NOT EXISTS lists (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS tags (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS task_tags (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, tag_id)
);
CREATE TABLE IF NOT EXISTS task_completions (
  task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  PRIMARY KEY (task_id, date)
);
INSERT OR IGNORE INTO lists (id, name, created_at) VALUES ('inbox', 'Bandeja', '${inboxCreatedAt}');
`;

const SCHEMA_V3 = (now: string) => `
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'cash',
  initial_balance_cents INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  color TEXT NOT NULL,
  icon TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS transactions (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  to_account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  amount_cents INTEGER NOT NULL,
  note TEXT,
  date TEXT NOT NULL,
  recurring_id TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS budgets (
  category_id TEXT PRIMARY KEY NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  monthly_cents INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS debts (
  id TEXT PRIMARY KEY NOT NULL,
  person TEXT NOT NULL,
  direction TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  note TEXT,
  settled_at TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recurring (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  amount_cents INTEGER NOT NULL,
  day_of_month INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS recurring_log (
  recurring_id TEXT NOT NULL REFERENCES recurring(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (recurring_id, date)
);
CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date);
CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category_id);
CREATE INDEX IF NOT EXISTS idx_recurring_active ON recurring(active);

INSERT OR IGNORE INTO accounts (id, name, kind, initial_balance_cents, archived, created_at)
VALUES ('cash', 'Efectivo', 'cash', 0, 0, '${now}');

INSERT OR IGNORE INTO categories (id, name, kind, color, icon, sort_order, created_at) VALUES
  ('cat-comida', 'Comida', 'expense', '#D08050', 'shopping-cart', 1, '${now}'),
  ('cat-transporte', 'Transporte', 'expense', '#7C93A8', 'truck', 2, '${now}'),
  ('cat-vivienda', 'Vivienda', 'expense', '#A3829A', 'home', 3, '${now}'),
  ('cat-salud', 'Salud', 'expense', '#93A883', 'heart', 4, '${now}'),
  ('cat-ocio', 'Ocio', 'expense', '#D9A441', 'film', 5, '${now}'),
  ('cat-compras', 'Compras', 'expense', '#8F8A5E', 'shopping-bag', 6, '${now}'),
  ('cat-suscripciones', 'Suscripciones', 'expense', '#C2614E', 'repeat', 7, '${now}'),
  ('cat-educacion', 'Educación', 'expense', '#6FA391', 'book', 8, '${now}'),
  ('cat-otros', 'Otros', 'expense', '#A67B5B', 'more-horizontal', 9, '${now}'),
  ('cat-salario', 'Salario', 'income', '#93A883', 'briefcase', 10, '${now}'),
  ('cat-freelance', 'Freelance', 'income', '#7C93A8', 'code', 11, '${now}'),
  ('cat-regalos', 'Regalos', 'income', '#A3829A', 'gift', 12, '${now}'),
  ('cat-otros-ingresos', 'Otros ingresos', 'income', '#D9A441', 'trending-up', 13, '${now}');
`;

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

async function open(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync('lifeos.db');
  await db.execAsync('PRAGMA journal_mode = WAL;');
  await db.execAsync('PRAGMA foreign_keys = ON;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const version = row?.user_version ?? 0;
  if (version < 1) {
    await db.execAsync(SCHEMA_V1);
  }
  // Convergencia idempotente en cada arranque: sana migraciones interrumpidas
  // o estados incoherentes (p. ej. user_version alto pero sin alguna tabla/columna).
  await db.withTransactionAsync(async () => {
    const nowIso = new Date().toISOString();
    await db.execAsync(SCHEMA_V2(nowIso));
    const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(tasks)');
    const names = new Set(cols.map((c) => c.name));
    if (!names.has('repeat_daily')) {
      await db.execAsync('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
    }
    if (!names.has('list_id')) {
      // Sin REFERENCES: SQLite prohíbe ADD COLUMN con FK y default no-NULL;
      // la integridad de list_id se mantiene en la capa de repos (deleteList reasigna).
      await db.execAsync("ALTER TABLE tasks ADD COLUMN list_id TEXT NOT NULL DEFAULT 'inbox';");
    }
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_tasks_list ON tasks(list_id);');
    await db.execAsync('CREATE INDEX IF NOT EXISTS idx_completions_date ON task_completions(date);');
    await db.execAsync(SCHEMA_V3(nowIso));
    if (version < 3) {
      await db.execAsync('PRAGMA user_version = 3;');
    }
    // v4: moneda por registro. ADD COLUMN con DEFAULT constante es el único
    // ALTER permitido con NOT NULL; rellena las filas existentes con 'CUP'.
    for (const table of ['accounts', 'transactions', 'budgets', 'debts', 'recurring']) {
      const currencyCols = await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
      if (!currencyCols.some((c) => c.name === 'currency')) {
        await db.execAsync(`ALTER TABLE ${table} ADD COLUMN currency TEXT NOT NULL DEFAULT 'CUP';`);
      }
    }
    if (version < 4) {
      await db.execAsync('PRAGMA user_version = 4;');
    }
    // v5: recordatorio diario por hábito (HH:MM local; NULL = sin recordatorio)
    const habitCols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(habits)');
    if (!habitCols.some((c) => c.name === 'reminder_time')) {
      await db.execAsync('ALTER TABLE habits ADD COLUMN reminder_time TEXT;');
    }
    if (version < 5) {
      await db.execAsync('PRAGMA user_version = 5;');
    }
  });
  return db;
}

export function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = open().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}
