import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const src = readFileSync(new URL('../src/db/client.ts', import.meta.url), 'utf8');
const s1 = src.indexOf('const SCHEMA_V1 = `') + 'const SCHEMA_V1 = `'.length;
const SCHEMA_V1 = src.slice(s1, src.indexOf('`', s1));
const s2 = src.indexOf('=> `') + '=> `'.length;
const SCHEMA_V2 = src
  .slice(s2, src.indexOf('`', s2))
  .replace('${inboxCreatedAt}', '2026-01-01T00:00:00.000Z');
const v3Anchor = 'const SCHEMA_V3 = (now: string) => `';
const s3 = src.indexOf(v3Anchor) + v3Anchor.length;
const SCHEMA_V3 = src
  .slice(s3, src.indexOf('`;', s3))
  .split('${now}')
  .join('2026-01-01T00:00:00.000Z');

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`ok   ${name}`);
  else {
    failures += 1;
    console.error(`FAIL ${name}`);
  }
}

// Espejo de la convergencia de open() en client.ts
function heal(db, version) {
  db.exec(SCHEMA_V2);
  const cols = db.prepare('PRAGMA table_info(tasks)').all();
  const names = new Set(cols.map((c) => c.name));
  if (!names.has('repeat_daily')) {
    db.exec('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
  }
  if (!names.has('list_id')) {
    db.exec("ALTER TABLE tasks ADD COLUMN list_id TEXT NOT NULL DEFAULT 'inbox';");
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_list ON tasks(list_id);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_completions_date ON task_completions(date);');
  db.exec(SCHEMA_V3);
  if (version < 3) {
    db.exec('PRAGMA user_version = 3;');
  }
  for (const table of ['accounts', 'transactions', 'budgets', 'debts', 'recurring']) {
    const tcols = db.prepare(`PRAGMA table_info(${table})`).all();
    if (!tcols.some((c) => c.name === 'currency')) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN currency TEXT NOT NULL DEFAULT 'CUP';`);
    }
  }
  if (version < 4) {
    db.exec('PRAGMA user_version = 4;');
  }
  const habitCols = db.prepare('PRAGMA table_info(habits)').all();
  if (!habitCols.some((c) => c.name === 'reminder_time')) {
    db.exec('ALTER TABLE habits ADD COLUMN reminder_time TEXT;');
  }
  if (version < 5) {
    db.exec('PRAGMA user_version = 5;');
  }
}

const versionOf = (db) => db.prepare('PRAGMA user_version').get().user_version;
const colNames = (db) => new Set(db.prepare('PRAGMA table_info(tasks)').all().map((c) => c.name));
const seedV1 = (db) => {
  db.exec(SCHEMA_V1);
  db.exec(
    "INSERT INTO tasks (id, title, created_at, updated_at) VALUES ('t1', 'tarea fase 1', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');"
  );
  db.exec('PRAGMA user_version = 1;');
};

// A: estado parcial del usuario (tablas v2 + repeat_daily suelta, version 1)
{
  const db = new DatabaseSync(':memory:');
  seedV1(db);
  db.exec(SCHEMA_V2);
  db.exec('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
  db.exec('PRAGMA user_version = 1;');
  let err = null;
  try {
    heal(db, 1);
  } catch (e) {
    err = e;
    console.error('A err:', e.message);
  }
  check('A: sana estado parcial sin error', err === null);
  check('A: user_version queda en 5', versionOf(db) === 5);
  check('A: columnas presentes', colNames(db).has('repeat_daily') && colNames(db).has('list_id'));
  let row = null;
  try {
    row = db.prepare('SELECT title, list_id, repeat_daily FROM tasks WHERE id = ?').get('t1');
  } catch (e) {
    console.error('row err:', e.message);
  }
  check(
    'A: datos v1 intactos con defaults',
    !!row && row.title === 'tarea fase 1' && row.list_id === 'inbox' && row.repeat_daily === 0
  );
  check('A: inbox sembrado', db.prepare("SELECT COUNT(*) AS n FROM lists WHERE id = 'inbox'").get().n === 1);
}

// B: v1 limpio
{
  const db = new DatabaseSync(':memory:');
  seedV1(db);
  let err = null;
  try {
    heal(db, 1);
    heal(db, 2); // idempotencia: segunda pasada (p. ej. reinicio tras crash post-migración)
  } catch (e) {
    err = e;
  }
  check('B: v1 limpio migra y es idempotente', err === null && versionOf(db) === 5);
  check('B: datos intactos', db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n === 1);
}

// C: parcial tardío (ambas columnas e índices ya existen, version 1)
{
  const db = new DatabaseSync(':memory:');
  seedV1(db);
  db.exec(SCHEMA_V2);
  db.exec('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
  db.exec("ALTER TABLE tasks ADD COLUMN list_id TEXT NOT NULL DEFAULT 'inbox';");
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_list ON tasks(list_id);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_completions_date ON task_completions(date);');
  db.exec('PRAGMA user_version = 1;');
  let err = null;
  try {
    heal(db, 1);
  } catch (e) {
    err = e;
  }
  check('C: parcial tardío sana sin duplicate column', err === null && versionOf(db) === 5);
}

// D: estado incoherente real del usuario (user_version=2 pero falta list_id)
{
  const db = new DatabaseSync(':memory:');
  seedV1(db);
  db.exec(SCHEMA_V2);
  db.exec('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
  db.exec('PRAGMA user_version = 2;');
  let err = null;
  try {
    heal(db, 2);
  } catch (e) {
    err = e;
    console.error('D err:', e.message);
  }
  check('D: sana user_version=2 sin list_id', err === null && colNames(db).has('list_id'));
  let insertOk = true;
  try {
    db.exec(
      "INSERT INTO tasks (id, title, list_id, repeat_daily, created_at, updated_at) VALUES ('t2', 'guardar', 'inbox', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');"
    );
  } catch (e) {
    insertOk = false;
    console.error('D insert err:', e.message);
  }
  check('D: insert con list_id funciona tras sanar', insertOk);
  check('D: version sube a 5', versionOf(db) === 5);
}

// E: BD v2 completa y coherente → v3 (tabla de tareas con datos de la fase anterior)
{
  const db = new DatabaseSync(':memory:');
  seedV1(db);
  db.exec(SCHEMA_V2);
  db.exec('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
  db.exec("ALTER TABLE tasks ADD COLUMN list_id TEXT NOT NULL DEFAULT 'inbox';");
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_list ON tasks(list_id);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_completions_date ON task_completions(date);');
  db.exec('PRAGMA user_version = 2;');
  let err = null;
  try {
    heal(db, 2);
    heal(db, 4); // idempotencia: segundo arranque ya en v5
  } catch (e) {
    err = e;
    console.error('E err:', e.message);
  }
  check('E: v2 → v5 sin error y version 5', err === null && versionOf(db) === 5);
  check(
    'E: cuenta Efectivo sembrada una sola vez',
    db.prepare("SELECT COUNT(*) AS n FROM accounts WHERE id = 'cash'").get().n === 1
  );
  check(
    'E: 13 categorías preset sembradas una sola vez',
    db.prepare('SELECT COUNT(*) AS n FROM categories').get().n === 13
  );
  check('E: tablas v3 presentes', ['transactions', 'budgets', 'debts', 'recurring', 'recurring_log'].every((t) => {
    const row = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?").get(t);
    return !!row;
  }));
  check('E: datos v2 intactos', db.prepare('SELECT COUNT(*) AS n FROM tasks').get().n === 1);
  let txInsertOk = true;
  try {
    db.exec(
      "INSERT INTO transactions (id, kind, account_id, amount_cents, date, created_at) VALUES ('tx1', 'expense', 'cash', 1234, '2026-12-21', '2026-01-01T00:00:00.000Z');"
    );
  } catch (e) {
    txInsertOk = false;
    console.error('E insert err:', e.message);
  }
  check('E: insert de movimiento funciona', txInsertOk);
  db.exec('PRAGMA foreign_keys = ON;');
  let fkOk = false;
  try {
    db.exec("INSERT INTO transactions (id, kind, account_id, amount_cents, date, created_at) VALUES ('tx2', 'expense', 'no-existe', 1, '2026-12-21', 'x');");
  } catch {
    fkOk = true;
  }
  check('E: FK de cuenta rechazada con foreign_keys ON', fkOk);
}

// F: BD v3 coherente (sin columnas currency) → v4
{
  const db = new DatabaseSync(':memory:');
  seedV1(db);
  db.exec(SCHEMA_V2);
  db.exec('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
  db.exec("ALTER TABLE tasks ADD COLUMN list_id TEXT NOT NULL DEFAULT 'inbox';");
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_list ON tasks(list_id);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_completions_date ON task_completions(date);');
  db.exec(SCHEMA_V3);
  db.exec('PRAGMA user_version = 3;');
  // datos de la era v3: movimiento y cuenta sin columna currency
  db.exec(
    "INSERT INTO transactions (id, kind, account_id, amount_cents, date, created_at) VALUES ('tx-v3', 'expense', 'cash', 999, '2026-12-01', '2026-01-01T00:00:00.000Z');"
  );
  let err = null;
  try {
    heal(db, 3);
    heal(db, 4); // idempotencia: segundo arranque ya en v5
  } catch (e) {
    err = e;
    console.error('F err:', e.message);
  }
  check('F: v3 → v5 sin error y version 5', err === null && versionOf(db) === 5);
  check(
    'F: currency presente en las 5 tablas',
    ['accounts', 'transactions', 'budgets', 'debts', 'recurring'].every((t) =>
      db.prepare(`PRAGMA table_info(${t})`).all().some((c) => c.name === 'currency')
    )
  );
  const old = db.prepare("SELECT currency FROM transactions WHERE id = 'tx-v3'").get();
  check("F: fila v3 existente rellenada con 'CUP'", !!old && old.currency === 'CUP');
  let insertOk = true;
  try {
    db.exec(
      "INSERT INTO transactions (id, kind, account_id, amount_cents, currency, date, created_at) VALUES ('tx-v4', 'expense', 'cash', 500, 'USD', '2026-12-02', '2026-01-01T00:00:00.000Z');"
    );
  } catch (e) {
    insertOk = false;
    console.error('F insert err:', e.message);
  }
  check('F: insert con currency explícita funciona', insertOk);
  check('F: datos v3 intactos', db.prepare('SELECT COUNT(*) AS n FROM transactions').get().n === 2);
}

// G: estado incoherente (user_version=4 pero sin columnas currency) → sana
{
  const db = new DatabaseSync(':memory:');
  seedV1(db);
  db.exec(SCHEMA_V2);
  db.exec('ALTER TABLE tasks ADD COLUMN repeat_daily INTEGER NOT NULL DEFAULT 0;');
  db.exec("ALTER TABLE tasks ADD COLUMN list_id TEXT NOT NULL DEFAULT 'inbox';");
  db.exec('CREATE INDEX IF NOT EXISTS idx_tasks_list ON tasks(list_id);');
  db.exec('CREATE INDEX IF NOT EXISTS idx_completions_date ON task_completions(date);');
  db.exec(SCHEMA_V3);
  db.exec('PRAGMA user_version = 4;'); // version alta, migración v4 interrumpida
  let err = null;
  try {
    heal(db, 4);
  } catch (e) {
    err = e;
    console.error('G err:', e.message);
  }
  check('G: sana version=4 sin columnas currency', err === null);
  check(
    'G: currency presente en las 5 tablas tras sanar',
    ['accounts', 'transactions', 'budgets', 'debts', 'recurring'].every((t) =>
      db.prepare(`PRAGMA table_info(${t})`).all().some((c) => c.name === 'currency')
    )
  );
  check('G: version sube a 5', versionOf(db) === 5);
  check(
    'G: reminder_time presente en habits',
    db.prepare('PRAGMA table_info(habits)').all().some((c) => c.name === 'reminder_time')
  );
}

if (failures > 0) {
  console.error(`\n${failures} FALLANDO`);
  process.exit(1);
}
console.log('\nMIGRACIÓN AUTORREPARABLE VERIFICADA');
