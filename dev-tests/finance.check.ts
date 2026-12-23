import {
  parseAmountToCents,
  formatCents,
  formatMultiCents,
  isCurrencyCode,
  isValidDateKey,
} from '../src/features/finance/money';
import {
  accountBalancesByCurrency,
  budgetProgress,
  lastMonthKeys,
  monthlyTrend,
  monthSummary,
  monthSummaryByCurrency,
  recurringDateFor,
  spendingByCategory,
  totalBalancesByCurrency,
} from '../src/features/finance/financeMath';
import type { Account, CurrencyCode, Transaction } from '../src/db/types';

let failures = 0;
function check(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) {
    failures += 1;
    console.error(`FAIL ${name}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
  } else {
    console.log(`ok   ${name}`);
  }
}

// money
check('parse entero', parseAmountToCents('12'), 1200);
check('parse coma decimal', parseAmountToCents('12,5'), 1250);
check('parse punto decimal', parseAmountToCents('12.50'), 1250);
check('parse millar es-ES', parseAmountToCents('1.234,56'), 123456);
check('parse vacío', parseAmountToCents('  '), null);
check('parse cero', parseAmountToCents('0'), null);
check('parse negativo', parseAmountToCents('-5'), null);
check('parse basura', parseAmountToCents('abc'), null);
check('parse 3 decimales', parseAmountToCents('12,567'), null);
check('format', formatCents(123456, '€'), '1.234,56 €');
check('format negativo', formatCents(-500, '$'), '-5,00 $');
check('dateKey válida', isValidDateKey('2026-12-21'), true);
check('dateKey inválida', isValidDateKey('21/12/2026'), false);

// multimoneda: formato y validación
check('isCurrencyCode CUP', isCurrencyCode('CUP'), true);
check('isCurrencyCode inválida', isCurrencyCode('GBP'), false);
check('isCurrencyCode null', isCurrencyCode(null), false);
check('multi une por · en orden CUP,USD,EUR', formatMultiCents({ EUR: 10000, CUP: 200000, USD: 5000 }, 'CUP'), '2.000,00 CUP · 50,00 USD · 100,00 EUR');
check('multi omite ceros', formatMultiCents({ CUP: 0, USD: 5000 }, 'CUP'), '50,00 USD');
check('multi todo cero usa respaldo', formatMultiCents({}, 'EUR'), '0,00 EUR');

function account(id: string, initial: number, currency: CurrencyCode = 'CUP'): Account {
  return { id, name: id, kind: 'cash', initialBalanceCents: initial, currency, archived: false, createdAt: '' };
}

function tx(over: Partial<Transaction>): Transaction {
  return {
    id: over.id ?? 'x1',
    kind: 'expense',
    accountId: 'a1',
    toAccountId: null,
    categoryId: 'c1',
    amountCents: 100,
    currency: 'CUP',
    note: null,
    date: '2026-12-05',
    recurringId: null,
    createdAt: '',
    ...over,
  };
}

// balances por moneda
const accs = [account('a1', 5000), account('a2', 0)];
const txs = [
  tx({ id: 't1', kind: 'expense', accountId: 'a1', amountCents: 1234, date: '2026-12-01' }),
  tx({ id: 't2', kind: 'income', accountId: 'a1', amountCents: 2000, date: '2026-12-02' }),
  tx({ id: 't3', kind: 'transfer', accountId: 'a1', toAccountId: 'a2', categoryId: null, amountCents: 500, date: '2026-12-03' }),
  tx({ id: 't4', kind: 'expense', accountId: 'a1', categoryId: 'c2', amountCents: 300, date: '2026-11-15' }),
];
check('balance cuenta CUP (incluye mes anterior)', accountBalancesByCurrency(accs[0], txs), { CUP: 5000 - 1234 + 2000 - 500 - 300 });
check('balance destino transferencia', accountBalancesByCurrency(accs[1], txs), { CUP: 500 });
check('balance total ignora transferencias internas', totalBalancesByCurrency(accs, txs), { CUP: 5000 - 1234 + 2000 - 300 });

// balances mezclando monedas: cada movimiento suma en la suya
const multiAccs = [account('m1', 10000, 'USD'), account('m2', 0, 'CUP')];
const multiTxs = [
  tx({ id: 'm-t1', kind: 'expense', accountId: 'm1', amountCents: 2500, currency: 'USD' }),
  tx({ id: 'm-t2', kind: 'income', accountId: 'm1', amountCents: 300000, currency: 'CUP' }),
  tx({ id: 'm-t3', kind: 'transfer', accountId: 'm1', toAccountId: 'm2', categoryId: null, amountCents: 5000, currency: 'EUR' }),
];
check('cuenta USD con gasto USD e ingreso CUP', accountBalancesByCurrency(multiAccs[0], multiTxs), { USD: 10000 - 2500, CUP: 300000, EUR: -5000 });
check('transferencia EUR entra al destino en EUR', accountBalancesByCurrency(multiAccs[1], multiTxs), { CUP: 0, EUR: 5000 });
check('total multimoneda agrupa sin convertir', totalBalancesByCurrency(multiAccs, multiTxs), { CUP: 300000, USD: 7500 });

// resumen mensual
check('resumen mes actual', monthSummary(txs, '2026-12'), { income: 2000, expense: 1234, balance: 766 });
check('resumen mes anterior', monthSummary(txs, '2026-11'), { income: 0, expense: 300, balance: -300 });
check('resumen mes vacío', monthSummary(txs, '2026-10'), { income: 0, expense: 0, balance: 0 });
check('resumen filtrado por moneda', monthSummary(multiTxs, '2026-12', 'USD'), { income: 0, expense: 2500, balance: -2500 });
check('resumen por moneda solo incluye activas', monthSummaryByCurrency(multiTxs, '2026-12'), {
  CUP: { income: 300000, expense: 0, balance: 300000 },
  USD: { income: 0, expense: 2500, balance: -2500 },
});

// por categoría
const slices = spendingByCategory(txs, '2026-12', 'CUP');
check('categorías ordenadas desc', slices.map((s) => [s.categoryId, s.total]), [['c1', 1234]]);
check('porcentajes', slices.map((s) => Math.round(s.pct * 100)), [100]);
const slices2 = spendingByCategory(
  [tx({ id: 'p1', categoryId: 'c1', amountCents: 300 }), tx({ id: 'p2', categoryId: 'c2', amountCents: 700 })],
  '2026-12',
  'CUP'
);
check('varias categorías desc', slices2.map((s) => s.categoryId), ['c2', 'c1']);
check('ingresos excluidos del anillo', spendingByCategory([tx({ kind: 'income', amountCents: 999 })], '2026-12', 'CUP'), []);
check('anillo filtra por moneda', spendingByCategory(multiTxs, '2026-12', 'CUP'), []);
check('anillo moneda con gastos', spendingByCategory(multiTxs, '2026-12', 'USD').map((s) => s.total), [2500]);

// presupuestos
check('budget ok', budgetProgress(5000, 10000), { pct: 0.5, state: 'ok' });
check('budget warn', budgetProgress(8500, 10000).state, 'warn');
check('budget over', budgetProgress(10500, 10000).state, 'over');
check('budget cero no divide', budgetProgress(100, 0), { pct: 0, state: 'ok' });

// meses y tendencia
check('últimos 3 meses', lastMonthKeys('2026-03', 3), ['2026-01', '2026-02', '2026-03']);
check('cruce de año', lastMonthKeys('2026-01', 3), ['2025-11', '2025-12', '2026-01']);
const trend = monthlyTrend(txs, ['2026-11', '2026-12'], 'CUP');
check('tendencia', trend, [
  { monthKey: '2026-11', income: 0, expense: 300 },
  { monthKey: '2026-12', income: 2000, expense: 1234 },
]);
check('tendencia filtrada por moneda', monthlyTrend(multiTxs, ['2026-12'], 'CUP'), [
  { monthKey: '2026-12', income: 300000, expense: 0 },
]);

// recurrentes
check('día normal', recurringDateFor('2026-12', 5), '2026-12-05');
check('día con pad', recurringDateFor('2026-12', 28), '2026-12-28');
check('día fuera de rango se limita', recurringDateFor('2026-02', 31), '2026-02-28');

if (failures > 0) {
  console.error(`\n${failures} FALLANDO`);
  process.exit(1);
}
console.log('\nFINANCE MATH VERIFICADO');
