import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import {
  listAccounts,
  listBudgets,
  listCategories,
  listAllTransactions,
  materializeRecurring,
} from '../../db/financeRepos';
import type { Account, Budget, Category, CurrencyCode, Transaction } from '../../db/types';
import { AddRow, EmptyState, IconButton, Screen, ScreenHeader, SectionLabel, Segmented, Surface } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { useSettings } from '../../store/settings';
import { dateKey } from '../habits/streaks';
import {
  accountBalancesByCurrency,
  budgetProgress,
  lastMonthKeys,
  monthOf,
  monthSummaryByCurrency,
  monthlyTrend,
  spendingByCategory,
  totalBalancesByCurrency,
} from './financeMath';
import { CURRENCIES, formatCents, formatMultiCents, isCurrencyCode } from './money';
import { DonutChart } from './DonutChart';
import { TransactionSheet } from './TransactionSheet';
import { ACCOUNT_KIND_ICONS } from './constants';

export function FinanceScreen() {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const settingsCurrency = useSettings((s) => s.currency);
  const defaultCurrency: CurrencyCode = isCurrencyCode(settingsCurrency) ? settingsCurrency : 'CUP';
  const [chartCurrency, setChartCurrency] = useState<CurrencyCode | null>(null);
  const activeChartCurrency: CurrencyCode = chartCurrency ?? defaultCurrency;
  const today = useMemo(() => new Date(), []);
  const todayKey = dateKey(today);
  const currentMonthKey = todayKey.slice(0, 7);

  const [monthOffset, setMonthOffset] = useState(0);
  const monthDate = useMemo(
    () => new Date(today.getFullYear(), today.getMonth() + monthOffset, 1),
    [today, monthOffset]
  );
  const monthKey = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [sheetTx, setSheetTx] = useState<Transaction | 'new' | null>(null);

  const reload = useCallback(async () => {
    try {
      setLoadError(null);
      if (monthKey <= currentMonthKey) await materializeRecurring(monthKey, todayKey);
      const [a, c, t, b] = await Promise.all([
        listAccounts(),
        listCategories(),
        listAllTransactions(),
        listBudgets(),
      ]);
      setAccounts(a);
      setCategories(c);
      setTxs(t);
      setBudgets(b);
    } catch {
      setLoadError('No se pudieron cargar los datos financieros.');
    }
  }, [monthKey, currentMonthKey, todayKey]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const monthTxs = useMemo(() => txs.filter((t) => monthOf(t.date) === monthKey), [txs, monthKey]);
  const monthSummaries = useMemo(() => monthSummaryByCurrency(txs, monthKey), [txs, monthKey]);
  const summaryCurrencies = useMemo(() => {
    const active = CURRENCIES.filter((c) => monthSummaries[c]);
    return active.length > 0 ? active : [defaultCurrency];
  }, [monthSummaries, defaultCurrency]);
  const totalBalances = useMemo(() => totalBalancesByCurrency(accounts, txs), [accounts, txs]);
  const slices = useMemo(
    () => spendingByCategory(txs, monthKey, activeChartCurrency),
    [txs, monthKey, activeChartCurrency]
  );
  const trendKeys = useMemo(() => lastMonthKeys(monthKey, 6), [monthKey]);
  const trend = useMemo(
    () => monthlyTrend(txs, trendKeys, activeChartCurrency),
    [txs, trendKeys, activeChartCurrency]
  );
  const trendMax = Math.max(1, ...trend.map((p) => Math.max(p.income, p.expense)));

  const movementsByDate = useMemo(() => {
    const groups: { date: string; items: Transaction[] }[] = [];
    for (const t of monthTxs) {
      const last = groups[groups.length - 1];
      if (last && last.date === t.date) last.items.push(t);
      else groups.push({ date: t.date, items: [t] });
    }
    return groups;
  }, [monthTxs]);

  const txTitle = (t: Transaction): string => {
    if (t.kind === 'transfer') {
      const from = accountById.get(t.accountId)?.name ?? '—';
      const to = accountById.get(t.toAccountId ?? '')?.name ?? '—';
      return `${from} → ${to}`;
    }
    return categoryById.get(t.categoryId ?? '')?.name ?? 'Sin categoría';
  };

  const txAmountText = (t: Transaction): { text: string; color: string } => {
    if (t.kind === 'income') return { text: `+ ${formatCents(t.amountCents, t.currency)}`, color: colors.success };
    if (t.kind === 'expense') return { text: `− ${formatCents(t.amountCents, t.currency)}`, color: colors.danger };
    return { text: formatCents(t.amountCents, t.currency), color: colors.textSecondary };
  };

  const isCurrentMonth = monthKey === currentMonthKey;
  const canGoNext = monthOffset < 0;

  return (
    <Screen>
      <ScreenHeader
        title="Dinero"
        right={
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: 4 }}>
            <IconButton name="users" label="Deudas" onPress={() => router.push('/finance/debts')} />
            <IconButton name="sliders" label="Gestionar dinero" onPress={() => router.push('/finance/manage')} />
          </View>
        }
      />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.lg,
          paddingBottom: spacing.md,
        }}
      >
        <IconButton
          name="chevron-left"
          onPress={() => {
            Haptics.selectionAsync();
            setMonthOffset((o) => o - 1);
          }}
        />
        <Text
          style={{
            fontFamily: fonts.body.semibold,
            fontSize: fontSizes.callout,
            color: colors.text,
            letterSpacing: 1.6,
            textTransform: 'uppercase',
          }}
        >
          {format(monthDate, 'MMMM yyyy', { locale: es })}
        </Text>
        <IconButton
          name="chevron-right"
          color={canGoNext ? colors.textSecondary : colors.hairline}
          onPress={() => {
            if (!canGoNext) return;
            Haptics.selectionAsync();
            setMonthOffset((o) => o + 1);
          }}
        />
      </View>
      {loadError ? (
        <Text
          style={{
            paddingHorizontal: spacing.xl,
            paddingBottom: spacing.sm,
            fontFamily: fonts.body.medium,
            fontSize: fontSizes.callout,
            color: colors.danger,
          }}
        >
          {loadError}
        </Text>
      ) : null}
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl }}>
        <View style={{ paddingHorizontal: spacing.xl }}>
          <Surface>
            <Text
              style={{
                fontFamily: fonts.body.medium,
                fontSize: fontSizes.caption,
                color: colors.textTertiary,
                letterSpacing: 1.6,
                textTransform: 'uppercase',
              }}
            >
              Balance del mes
            </Text>
            {summaryCurrencies.map((c) => {
              const s = monthSummaries[c] ?? { income: 0, expense: 0, balance: 0 };
              return (
                <View key={c}>
                  <Text
                    style={{
                      fontFamily: fonts.display.medium,
                      fontSize: fontSizes.hero * 0.62,
                      color: s.balance >= 0 ? colors.text : colors.danger,
                      marginTop: spacing.xs,
                    }}
                  >
                    {formatCents(s.balance, c)}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: spacing.xl, marginTop: spacing.sm }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Feather name="arrow-down-left" size={14} color={colors.success} />
                      <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.success }}>
                        {formatCents(s.income, c)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Feather name="arrow-up-right" size={14} color={colors.danger} />
                      <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.danger }}>
                        {formatCents(s.expense, c)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: spacing.md,
                borderTopWidth: 1,
                borderTopColor: colors.hairline,
                marginTop: spacing.md,
                paddingTop: spacing.md,
              }}
            >
              <Text
                style={{
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.caption,
                  color: colors.textTertiary,
                  letterSpacing: 1.6,
                  textTransform: 'uppercase',
                }}
              >
                Total
              </Text>
              <Text
                style={{
                  flex: 1,
                  textAlign: 'right',
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.callout,
                  color: colors.text,
                }}
              >
                {formatMultiCents(totalBalances, defaultCurrency)}
              </Text>
            </View>
          </Surface>
        </View>
        <View style={{ paddingTop: spacing.md }}>
          <AddRow label="Añadir movimiento" onPress={() => setSheetTx('new')} />
        </View>

        <SectionLabel label="Cuentas" count={accounts.length} />
        {accounts.map((a) => {
          const balances = accountBalancesByCurrency(a, txs);
          const anyNegative = CURRENCIES.some((c) => (balances[c] ?? 0) < 0);
          return (
            <View
              key={a.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                paddingHorizontal: spacing.xl,
                paddingVertical: spacing.sm + 2,
              }}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather name={ACCOUNT_KIND_ICONS[a.kind]} size={15} color={colors.textSecondary} />
              </View>
              <Text style={{ flex: 1, fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>
                {a.name}
              </Text>
              <Text
                style={{
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.body,
                  color: anyNegative ? colors.danger : colors.text,
                }}
              >
                {formatMultiCents(balances, defaultCurrency)}
              </Text>
            </View>
          );
        })}

        {budgets.length > 0 && monthKey <= currentMonthKey ? (
          <>
            <SectionLabel label="Presupuestos" />
            <View style={{ paddingHorizontal: spacing.xl, gap: spacing.md }}>
              {budgets.map((b) => {
                const cat = categoryById.get(b.categoryId);
                if (!cat) return null;
                const spent = txs
                  .filter(
                    (t) =>
                      t.kind === 'expense' &&
                      t.categoryId === b.categoryId &&
                      monthOf(t.date) === monthKey &&
                      t.currency === b.currency
                  )
                  .reduce((sum, t) => sum + t.amountCents, 0);
                const { pct, state } = budgetProgress(spent, b.monthlyCents);
                const barColor = state === 'over' ? colors.danger : state === 'warn' ? colors.warning : colors.success;
                return (
                  <View key={b.categoryId} style={{ gap: spacing.xs }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.text }}>
                        {cat.name}
                      </Text>
                      <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
                        {formatCents(spent, b.currency)} / {formatCents(b.monthlyCents, b.currency)}
                      </Text>
                    </View>
                    <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
                      <View
                        style={{
                          height: 6,
                          borderRadius: 3,
                          backgroundColor: barColor,
                          width: `${Math.min(pct, 1) * 100}%`,
                        }}
                      />
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        ) : null}

        <SectionLabel label="Estadísticas" />
        <View style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.sm }}>
          <Segmented
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
            value={activeChartCurrency}
            onChange={(v) => {
              Haptics.selectionAsync();
              setChartCurrency(v as CurrencyCode);
            }}
          />
        </View>
        {slices.length > 0 ? (
          <>
            <SectionLabel label="Gastos por categoría" />
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.xl,
                paddingHorizontal: spacing.xl,
                flexWrap: 'wrap',
              }}
            >
              <DonutChart
                slices={slices.map((s) => ({
                  color: categoryById.get(s.categoryId ?? '')?.color ?? colors.border,
                  pct: s.pct,
                }))}
                centerTop={formatCents(monthSummaries[activeChartCurrency]?.expense ?? 0, activeChartCurrency)}
                centerBottom="gastos"
              />
              <View style={{ flex: 1, minWidth: 140, gap: spacing.sm }}>
                {slices.slice(0, 6).map((s) => {
                  const cat = categoryById.get(s.categoryId ?? '');
                  return (
                    <View key={s.categoryId ?? 'none'} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: cat?.color ?? colors.border }} />
                      <Text
                        numberOfLines={1}
                        style={{ flex: 1, fontFamily: fonts.body.regular, fontSize: fontSizes.callout, color: colors.textSecondary }}
                      >
                        {cat?.name ?? 'Sin categoría'}
                      </Text>
                      <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.text }}>
                        {Math.round(s.pct * 100)}%
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </>
        ) : null}

        <SectionLabel label="Tendencia" count={6} />
        <View style={{ paddingHorizontal: spacing.xl }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md, height: 96 }}>
            {trend.map((p) => {
              const [y, m] = p.monthKey.split('-').map(Number);
              const d = new Date(y, m - 1, 1);
              return (
                <View key={p.monthKey} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3, height: 72 }}>
                    <View
                      style={{
                        width: 8,
                        borderRadius: 2,
                        backgroundColor: colors.success,
                        height: Math.max((p.income / trendMax) * 72, p.income > 0 ? 3 : 0),
                      }}
                    />
                    <View
                      style={{
                        width: 8,
                        borderRadius: 2,
                        backgroundColor: colors.danger,
                        height: Math.max((p.expense / trendMax) * 72, p.expense > 0 ? 3 : 0),
                      }}
                    />
                  </View>
                  <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
                    {format(d, 'MMM', { locale: es })}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        <SectionLabel label="Movimientos" count={monthTxs.length} />
        {monthTxs.length === 0 ? (
          <EmptyState line="Sin movimientos este mes. Toca «Añadir movimiento» para empezar." />
        ) : (
          movementsByDate.map((g) => (
            <View key={g.date}>
              <Text
                style={{
                  paddingHorizontal: spacing.xl,
                  paddingTop: spacing.sm,
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.caption,
                  color: colors.textTertiary,
                  letterSpacing: 1,
                  textTransform: 'uppercase',
                }}
              >
                {g.date === todayKey && isCurrentMonth
                  ? 'hoy'
                  : format(new Date(`${g.date}T12:00:00`), 'EEE d MMM', { locale: es })}
              </Text>
              {g.items.map((t) => {
                const cat = categoryById.get(t.categoryId ?? '');
                const amount = txAmountText(t);
                return (
                  <Pressable
                    key={t.id}
                    accessibilityRole="button"
                    onPress={() => {
                      Haptics.selectionAsync();
                      setSheetTx(t);
                    }}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: spacing.md,
                      paddingHorizontal: spacing.xl,
                      paddingVertical: spacing.md,
                    }}
                  >
                    <View
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 17,
                        backgroundColor: colors.surfaceAlt,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Feather
                        name={(t.kind === 'transfer' ? 'repeat' : cat?.icon ?? 'more-horizontal') as React.ComponentProps<typeof Feather>['name']}
                        size={15}
                        color={t.kind === 'transfer' ? colors.textSecondary : cat?.color ?? colors.textTertiary}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1} style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>
                        {txTitle(t)}
                      </Text>
                      {t.note ? (
                        <Text numberOfLines={1} style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
                          {t.note}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: amount.color }}>
                      {amount.text}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>
      <TransactionSheet
        tx={sheetTx === 'new' ? null : sheetTx}
        visible={sheetTx !== null}
        defaultDate={monthOffset === 0 ? todayKey : `${monthKey}-01`}
        onClose={() => setSheetTx(null)}
        onSaved={async () => {
          setSheetTx(null);
          await reload();
        }}
        onDeleted={async () => {
          setSheetTx(null);
          await reload();
        }}
      />
    </Screen>
  );
}
