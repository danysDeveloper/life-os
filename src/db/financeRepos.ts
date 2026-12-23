import { getDb } from './client';
import { uid } from '../lib/uid';
import { recurringDateFor } from '../features/finance/financeMath';
import { isCurrencyCode } from '../features/finance/money';
import type {
  Account,
  AccountKind,
  Budget,
  Category,
  CategoryKind,
  CurrencyCode,
  Debt,
  DebtDirection,
  Recurring,
  Transaction,
  TransactionKind,
} from './types';

// Las filas anteriores a v4 no tienen currency; el DEFAULT del ALTER ya las
// rellena con 'CUP', y este helper cubre cualquier valor inesperado.
const asCurrency = (v: string | null | undefined): CurrencyCode => (isCurrencyCode(v) ? v : 'CUP');

type AccountRow = {
  id: string;
  name: string;
  kind: string;
  initial_balance_cents: number;
  currency: string;
  archived: number;
  created_at: string;
};

const mapAccount = (r: AccountRow): Account => ({
  id: r.id,
  name: r.name,
  kind: r.kind as AccountKind,
  initialBalanceCents: r.initial_balance_cents,
  currency: asCurrency(r.currency),
  archived: r.archived === 1,
  createdAt: r.created_at,
});

export async function listAccounts(): Promise<Account[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<AccountRow>(
    'SELECT * FROM accounts ORDER BY created_at ASC'
  );
  return rows.map(mapAccount);
}

export type AccountInput = {
  name: string;
  kind: AccountKind;
  initialBalanceCents: number;
  currency: CurrencyCode;
};

export async function createAccount(input: AccountInput): Promise<Account> {
  const db = await getDb();
  const id = uid();
  const now = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO accounts (id, name, kind, initial_balance_cents, currency, archived, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
    [id, input.name, input.kind, input.initialBalanceCents, input.currency, now]
  );
  return { id, ...input, archived: false, createdAt: now };
}

export async function updateAccount(id: string, patch: AccountInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE accounts SET name = ?, kind = ?, initial_balance_cents = ?, currency = ? WHERE id = ?',
    [patch.name, patch.kind, patch.initialBalanceCents, patch.currency, id]
  );
}

// La FK cascada borra también sus movimientos (origen y destino).
export async function deleteAccount(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM accounts WHERE id = ?', [id]);
}

type CategoryRow = {
  id: string;
  name: string;
  kind: string;
  color: string;
  icon: string;
  sort_order: number;
  created_at: string;
};

const mapCategory = (r: CategoryRow): Category => ({
  id: r.id,
  name: r.name,
  kind: r.kind as CategoryKind,
  color: r.color,
  icon: r.icon,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
});

export async function listCategories(): Promise<Category[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<CategoryRow>(
    'SELECT * FROM categories ORDER BY sort_order ASC, created_at ASC'
  );
  return rows.map(mapCategory);
}

export type CategoryInput = { name: string; kind: CategoryKind; color: string; icon: string };

export async function createCategory(input: CategoryInput): Promise<Category> {
  const db = await getDb();
  const id = uid();
  const now = new Date().toISOString();
  const maxRow = await db.getFirstAsync<{ m: number | null }>(
    'SELECT MAX(sort_order) AS m FROM categories'
  );
  const sortOrder = (maxRow?.m ?? 0) + 1;
  await db.runAsync(
    'INSERT INTO categories (id, name, kind, color, icon, sort_order, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, input.name, input.kind, input.color, input.icon, sortOrder, now]
  );
  return { id, ...input, sortOrder, createdAt: now };
}

export async function updateCategory(id: string, patch: CategoryInput): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE categories SET name = ?, kind = ?, color = ?, icon = ? WHERE id = ?', [
    patch.name,
    patch.kind,
    patch.color,
    patch.icon,
    id,
  ]);
}

// FK: movimientos y recurrentes quedan con categoría NULL; presupuestos en cascada.
export async function deleteCategory(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM categories WHERE id = ?', [id]);
}

type TransactionRow = {
  id: string;
  kind: string;
  account_id: string;
  to_account_id: string | null;
  category_id: string | null;
  amount_cents: number;
  currency: string;
  note: string | null;
  date: string;
  recurring_id: string | null;
  created_at: string;
};

const mapTransaction = (r: TransactionRow): Transaction => ({
  id: r.id,
  kind: r.kind as TransactionKind,
  accountId: r.account_id,
  toAccountId: r.to_account_id,
  categoryId: r.category_id,
  amountCents: r.amount_cents,
  currency: asCurrency(r.currency),
  note: r.note,
  date: r.date,
  recurringId: r.recurring_id,
  createdAt: r.created_at,
});

export async function listTransactions(from: string, to: string): Promise<Transaction[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions WHERE date >= ? AND date <= ? ORDER BY date DESC, created_at DESC',
    [from, to]
  );
  return rows.map(mapTransaction);
}

export async function listAllTransactions(): Promise<Transaction[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions ORDER BY date DESC, created_at DESC'
  );
  return rows.map(mapTransaction);
}

export type TransactionInput = {
  kind: TransactionKind;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
  amountCents: number;
  currency: CurrencyCode;
  note: string | null;
  date: string;
};

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  const db = await getDb();
  const id = uid();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO transactions (id, kind, account_id, to_account_id, category_id, amount_cents, currency, note, date, recurring_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
    [
      id,
      input.kind,
      input.accountId,
      input.toAccountId,
      input.categoryId,
      input.amountCents,
      input.currency,
      input.note,
      input.date,
      now,
    ]
  );
  return { id, ...input, recurringId: null, createdAt: now };
}

export async function updateTransaction(id: string, patch: TransactionInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE transactions
     SET kind = ?, account_id = ?, to_account_id = ?, category_id = ?, amount_cents = ?, currency = ?, note = ?, date = ?
     WHERE id = ?`,
    [
      patch.kind,
      patch.accountId,
      patch.toAccountId,
      patch.categoryId,
      patch.amountCents,
      patch.currency,
      patch.note,
      patch.date,
      id,
    ]
  );
}

// Si la transacción venía de una regla recurrente, se marca el log como 'skipped'
// para que la materialización no la recree.
export async function deleteTransaction(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ recurring_id: string | null; date: string }>(
      'SELECT recurring_id, date FROM transactions WHERE id = ?',
      [id]
    );
    await db.runAsync('DELETE FROM transactions WHERE id = ?', [id]);
    if (row?.recurring_id) {
      await db.runAsync(
        "INSERT INTO recurring_log (recurring_id, date, status) VALUES (?, ?, 'skipped')\n         ON CONFLICT(recurring_id, date) DO UPDATE SET status = 'skipped'",
        [row.recurring_id, row.date]
      );
    }
  });
}

export async function listBudgets(): Promise<Budget[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<{ category_id: string; monthly_cents: number; currency: string }>(
    'SELECT * FROM budgets'
  );
  return rows.map((r) => ({
    categoryId: r.category_id,
    monthlyCents: r.monthly_cents,
    currency: asCurrency(r.currency),
  }));
}

export async function setBudget(
  categoryId: string,
  monthlyCents: number | null,
  currency: CurrencyCode = 'CUP'
): Promise<void> {
  const db = await getDb();
  if (monthlyCents === null) {
    await db.runAsync('DELETE FROM budgets WHERE category_id = ?', [categoryId]);
  } else {
    await db.runAsync(
      `INSERT INTO budgets (category_id, monthly_cents, currency) VALUES (?, ?, ?)
       ON CONFLICT(category_id) DO UPDATE SET monthly_cents = excluded.monthly_cents, currency = excluded.currency`,
      [categoryId, monthlyCents, currency]
    );
  }
}

type DebtRow = {
  id: string;
  person: string;
  direction: string;
  amount_cents: number;
  currency: string;
  note: string | null;
  settled_at: string | null;
  created_at: string;
};

const mapDebt = (r: DebtRow): Debt => ({
  id: r.id,
  person: r.person,
  direction: r.direction as DebtDirection,
  amountCents: r.amount_cents,
  currency: asCurrency(r.currency),
  note: r.note,
  settledAt: r.settled_at,
  createdAt: r.created_at,
});

export async function listDebts(): Promise<Debt[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<DebtRow>(
    'SELECT * FROM debts ORDER BY (settled_at IS NOT NULL) ASC, created_at DESC'
  );
  return rows.map(mapDebt);
}

export type DebtInput = {
  person: string;
  direction: DebtDirection;
  amountCents: number;
  currency: CurrencyCode;
  note: string | null;
};

export async function createDebt(input: DebtInput): Promise<Debt> {
  const db = await getDb();
  const id = uid();
  const now = new Date().toISOString();
  await db.runAsync(
    'INSERT INTO debts (id, person, direction, amount_cents, currency, note, settled_at, created_at) VALUES (?, ?, ?, ?, ?, ?, NULL, ?)',
    [id, input.person, input.direction, input.amountCents, input.currency, input.note, now]
  );
  return { id, ...input, settledAt: null, createdAt: now };
}

export async function updateDebt(id: string, patch: DebtInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    'UPDATE debts SET person = ?, direction = ?, amount_cents = ?, currency = ?, note = ? WHERE id = ?',
    [patch.person, patch.direction, patch.amountCents, patch.currency, patch.note, id]
  );
}

export async function setDebtSettled(id: string, settled: boolean): Promise<void> {
  const db = await getDb();
  await db.runAsync('UPDATE debts SET settled_at = ? WHERE id = ?', [
    settled ? new Date().toISOString() : null,
    id,
  ]);
}

export async function deleteDebt(id: string): Promise<void> {
  const db = await getDb();
  await db.runAsync('DELETE FROM debts WHERE id = ?', [id]);
}

type RecurringRow = {
  id: string;
  title: string;
  kind: string;
  account_id: string;
  category_id: string | null;
  amount_cents: number;
  currency: string;
  day_of_month: number;
  active: number;
  created_at: string;
};

const mapRecurring = (r: RecurringRow): Recurring => ({
  id: r.id,
  title: r.title,
  kind: r.kind as CategoryKind,
  accountId: r.account_id,
  categoryId: r.category_id,
  amountCents: r.amount_cents,
  currency: asCurrency(r.currency),
  dayOfMonth: r.day_of_month,
  active: r.active === 1,
  createdAt: r.created_at,
});

export async function listRecurring(): Promise<Recurring[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<RecurringRow>(
    'SELECT * FROM recurring ORDER BY day_of_month ASC, created_at ASC'
  );
  return rows.map(mapRecurring);
}

export type RecurringInput = {
  title: string;
  kind: CategoryKind;
  accountId: string;
  categoryId: string | null;
  amountCents: number;
  currency: CurrencyCode;
  dayOfMonth: number;
  active: boolean;
};

export async function createRecurring(input: RecurringInput): Promise<Recurring> {
  const db = await getDb();
  const id = uid();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO recurring (id, title, kind, account_id, category_id, amount_cents, currency, day_of_month, active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.title,
      input.kind,
      input.accountId,
      input.categoryId,
      input.amountCents,
      input.currency,
      input.dayOfMonth,
      input.active ? 1 : 0,
      now,
    ]
  );
  return { id, ...input, createdAt: now };
}

export async function updateRecurring(id: string, patch: RecurringInput): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE recurring SET title = ?, kind = ?, account_id = ?, category_id = ?, amount_cents = ?, currency = ?, day_of_month = ?, active = ?
     WHERE id = ?`,
    [
      patch.title,
      patch.kind,
      patch.accountId,
      patch.categoryId,
      patch.amountCents,
      patch.currency,
      patch.dayOfMonth,
      patch.active ? 1 : 0,
      id,
    ]
  );
}

// Conserva el historial materializado, desvinculándolo de la regla (recurring_id NULL).
// Imprescindible: si quedara un recurring_id huérfano, deleteTransaction fallaría al
// escribir en recurring_log (FK) y el movimiento no se podría borrar.
export async function deleteRecurring(id: string): Promise<void> {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE transactions SET recurring_id = NULL WHERE recurring_id = ?', [id]);
    await db.runAsync('DELETE FROM recurring WHERE id = ?', [id]);
  });
}

// Materialización idempotente: para cada regla activa, inserta la instancia del mes
// si su fecha <= todayKey y no hay log previo ('created' o 'skipped').
export async function materializeRecurring(monthKey: string, todayKey: string): Promise<void> {
  const db = await getDb();
  const rules = await db.getAllAsync<RecurringRow>(
    'SELECT * FROM recurring WHERE active = 1'
  );
  if (rules.length === 0) return;
  await db.withTransactionAsync(async () => {
    for (const rule of rules) {
      const date = recurringDateFor(monthKey, rule.day_of_month);
      if (date > todayKey) continue;
      const log = await db.getFirstAsync<{ status: string }>(
        'SELECT status FROM recurring_log WHERE recurring_id = ? AND date = ?',
        [rule.id, date]
      );
      if (log) continue;
      const now = new Date().toISOString();
      await db.runAsync(
        `INSERT INTO transactions (id, kind, account_id, to_account_id, category_id, amount_cents, currency, note, date, recurring_id, created_at)
         VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`,
        [uid(), rule.kind, rule.account_id, rule.category_id, rule.amount_cents, asCurrency(rule.currency), rule.title, date, rule.id, now]
      );
      await db.runAsync(
        "INSERT INTO recurring_log (recurring_id, date, status) VALUES (?, ?, 'created')",
        [rule.id, date]
      );
    }
  });
}
