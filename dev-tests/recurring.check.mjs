import { DatabaseSync } from 'node:sqlite';

// Prueba de aceptación S7: espejo de materializeRecurring (financeRepos.ts) sobre node:sqlite.
const SCHEMA = `
CREATE TABLE accounts (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL);
CREATE TABLE categories (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL);
CREATE TABLE transactions (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  to_account_id TEXT REFERENCES accounts(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CUP',
  note TEXT,
  date TEXT NOT NULL,
  recurring_id TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE recurring (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  kind TEXT NOT NULL,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  category_id TEXT REFERENCES categories(id) ON DELETE SET NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'CUP',
  day_of_month INTEGER NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);
CREATE TABLE recurring_log (
  recurring_id TEXT NOT NULL REFERENCES recurring(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL,
  PRIMARY KEY (recurring_id, date)
);
INSERT INTO accounts (id, name) VALUES ('cash', 'Efectivo');
`;

function materialize(db, monthKey, todayKey) {
  const rules = db.prepare('SELECT * FROM recurring WHERE active = 1').all();
  for (const rule of rules) {
    const day = Math.min(Math.max(rule.day_of_month, 1), 28);
    const date = `${monthKey}-${String(day).padStart(2, '0')}`;
    if (date > todayKey) continue;
    const log = db
      .prepare('SELECT status FROM recurring_log WHERE recurring_id = ? AND date = ?')
      .get(rule.id, date);
    if (log) continue;
    db.prepare(
      `INSERT INTO transactions (id, kind, account_id, to_account_id, category_id, amount_cents, currency, note, date, recurring_id, created_at)
       VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`
    ).run(`tx-${rule.id}-${date}`, rule.kind, rule.account_id, rule.category_id, rule.amount_cents, rule.currency, rule.title, date, rule.id, 'now');
    db.prepare("INSERT INTO recurring_log (recurring_id, date, status) VALUES (?, ?, 'created')").run(rule.id, date);
  }
}

function deleteTx(db, id) {
  const row = db.prepare('SELECT recurring_id, date FROM transactions WHERE id = ?').get(id);
  db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  if (row && row.recurring_id) {
    db.prepare(
      "INSERT INTO recurring_log (recurring_id, date, status) VALUES (?, ?, 'skipped') ON CONFLICT(recurring_id, date) DO UPDATE SET status = 'skipped'"
    ).run(row.recurring_id, row.date);
  }
}

function deleteRecurringRule(db, id) {
  db.prepare('UPDATE transactions SET recurring_id = NULL WHERE recurring_id = ?').run(id);
  db.prepare('DELETE FROM recurring WHERE id = ?').run(id);
}

let failures = 0;
function check(name, cond) {
  if (cond) console.log(`ok   ${name}`);
  else {
    failures += 1;
    console.error(`FAIL ${name}`);
  }
}

const addRule = (db, id, day, active = 1, currency = 'CUP') =>
  db
    .prepare('INSERT INTO recurring (id, title, kind, account_id, category_id, amount_cents, currency, day_of_month, active, created_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?, ?)')
    .run(id, `regla ${id}`, 'expense', 'cash', 500, currency, day, active, 'now');

const txCount = (db) => db.prepare('SELECT COUNT(*) AS n FROM transactions').get().n;

{
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  addRule(db, 'r5', 5);
  addRule(db, 'r25', 25);
  addRule(db, 'rp', 10, 0); // pausada

  materialize(db, '2026-12', '2026-12-21');
  check('materializa la regla con día <= hoy', txCount(db) === 1);
  check('no materializa día futuro (25 > 21)', !db.prepare("SELECT 1 FROM transactions WHERE date = '2026-12-25'").get());
  check('no materializa regla pausada', !db.prepare("SELECT 1 FROM transactions WHERE recurring_id = 'rp'").get());

  materialize(db, '2026-12', '2026-12-21');
  check('segunda pasada idempotente', txCount(db) === 1);

  deleteTx(db, 'tx-r5-2026-12-05');
  materialize(db, '2026-12', '2026-12-21');
  check('instancia borrada no se recrea (log skipped)', txCount(db) === 0);

  addRule(db, 'r7', 7);
  materialize(db, '2026-12', '2026-12-21');
  check('nueva regla materializa en el mismo mes', txCount(db) === 1);

  addRule(db, 'rusd', 8, 1, 'USD');
  materialize(db, '2026-12', '2026-12-21');
  const usdTx = db.prepare("SELECT currency FROM transactions WHERE recurring_id = 'rusd'").get();
  check('instancia hereda la moneda de la regla (USD)', !!usdTx && usdTx.currency === 'USD');

  deleteRecurringRule(db, 'r7');
  const orphan = db
    .prepare('SELECT COUNT(*) AS n FROM transactions WHERE recurring_id IS NOT NULL AND recurring_id NOT IN (SELECT id FROM recurring)')
    .get().n;
  check('borrar regla desvincula transacciones (sin huérfanos)', orphan === 0);
  let delOk = true;
  try {
    deleteTx(db, 'tx-r7-2026-12-07');
  } catch (e) {
    delOk = false;
    console.error('del err:', e.message);
  }
  check('borrar movimiento de regla eliminada no falla por FK', delOk && txCount(db) === 1);
}

if (failures > 0) {
  console.error(`\n${failures} FALLANDO`);
  process.exit(1);
}
console.log('\nMATERIALIZACIÓN RECURRENTES VERIFICADA');
