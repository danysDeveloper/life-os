import type { Account, CurrencyCode, Transaction } from '../../db/types';
import { CURRENCIES, type CurrencyMap } from './money';

export type MonthSummary = { income: number; expense: number; balance: number };
export type CategorySlice = { categoryId: string | null; total: number; pct: number };
export type TrendPoint = { monthKey: string; income: number; expense: number };
export type BudgetState = 'ok' | 'warn' | 'over';

export function monthOf(dateKey: string): string {
  return dateKey.slice(0, 7);
}

// Saldo de una cuenta desglosado por moneda: el balance inicial cuenta en la
// moneda de la cuenta; cada movimiento suma/resta en su propia moneda.
// Las transferencias mueven el importe en la moneda del movimiento (sin conversión).
export function accountBalancesByCurrency(account: Account, txs: Transaction[]): CurrencyMap {
  const bal: CurrencyMap = { [account.currency]: account.initialBalanceCents };
  const add = (cur: CurrencyCode, delta: number) => {
    bal[cur] = (bal[cur] ?? 0) + delta;
  };
  for (const t of txs) {
    if (t.kind === 'expense' && t.accountId === account.id) add(t.currency, -t.amountCents);
    else if (t.kind === 'income' && t.accountId === account.id) add(t.currency, t.amountCents);
    else if (t.kind === 'transfer') {
      if (t.accountId === account.id) add(t.currency, -t.amountCents);
      if (t.toAccountId === account.id) add(t.currency, t.amountCents);
    }
  }
  return bal;
}

// Dinero total (todas las cuentas) agrupado por moneda, sin conversión.
export function totalBalancesByCurrency(accounts: Account[], txs: Transaction[]): CurrencyMap {
  const total: CurrencyMap = {};
  for (const a of accounts) {
    const balances = accountBalancesByCurrency(a, txs);
    for (const cur of CURRENCIES) {
      const v = balances[cur];
      if (v != null) total[cur] = (total[cur] ?? 0) + v;
    }
  }
  for (const cur of CURRENCIES) {
    if (total[cur] === 0) delete total[cur];
  }
  return total;
}

export function monthSummary(txs: Transaction[], monthKey: string, currency?: CurrencyCode): MonthSummary {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (monthOf(t.date) !== monthKey || t.kind === 'transfer') continue;
    if (currency != null && t.currency !== currency) continue;
    if (t.kind === 'income') income += t.amountCents;
    else expense += t.amountCents;
  }
  return { income, expense, balance: income - expense };
}

// Resumen del mes por moneda; solo incluye monedas con algún ingreso o gasto.
export function monthSummaryByCurrency(
  txs: Transaction[],
  monthKey: string
): Partial<Record<CurrencyCode, MonthSummary>> {
  const out: Partial<Record<CurrencyCode, MonthSummary>> = {};
  for (const cur of CURRENCIES) {
    const s = monthSummary(txs, monthKey, cur);
    if (s.income !== 0 || s.expense !== 0) out[cur] = s;
  }
  return out;
}

export function spendingByCategory(
  txs: Transaction[],
  monthKey: string,
  currency: CurrencyCode
): CategorySlice[] {
  const totals = new Map<string | null, number>();
  let sum = 0;
  for (const t of txs) {
    if (t.kind !== 'expense' || monthOf(t.date) !== monthKey || t.currency !== currency) continue;
    totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.amountCents);
    sum += t.amountCents;
  }
  const slices = Array.from(totals.entries()).map(([categoryId, total]) => ({
    categoryId,
    total,
    pct: sum > 0 ? total / sum : 0,
  }));
  slices.sort((a, b) => b.total - a.total);
  return slices;
}

export function budgetProgress(spentCents: number, budgetCents: number): { pct: number; state: BudgetState } {
  if (budgetCents <= 0) return { pct: 0, state: 'ok' };
  const pct = spentCents / budgetCents;
  return { pct, state: pct > 1 ? 'over' : pct >= 0.8 ? 'warn' : 'ok' };
}

// Devuelve las n claves de mes (yyyy-MM) terminando en monthKey, de más antigua a más reciente.
export function lastMonthKeys(monthKey: string, n: number): string[] {
  const [y, m] = monthKey.split('-').map(Number);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

export function monthlyTrend(
  txs: Transaction[],
  monthKeys: string[],
  currency: CurrencyCode
): TrendPoint[] {
  return monthKeys.map((monthKey) => {
    const s = monthSummary(txs, monthKey, currency);
    return { monthKey, income: s.income, expense: s.expense };
  });
}

export function recurringDateFor(monthKey: string, dayOfMonth: number): string {
  const day = Math.min(Math.max(dayOfMonth, 1), 28);
  return `${monthKey}-${String(day).padStart(2, '0')}`;
}
