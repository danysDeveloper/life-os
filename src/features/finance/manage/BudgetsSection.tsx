import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import {
  listBudgets,
  listCategories,
  listAllTransactions,
  setBudget,
} from '../../../db/financeRepos';
import type { Budget, Category, CurrencyCode, Transaction } from '../../../db/types';
import { ConfirmDialog, Field, PrimaryButton, QuietButton, Segmented, Sheet } from '../../../components/ui';
import { useTheme } from '../../../theme/ThemeContext';
import { useSettings } from '../../../store/settings';
import { budgetProgress, monthOf } from '../financeMath';
import { CURRENCIES, formatCents, isCurrencyCode, parseAmountToCents } from '../money';

export function BudgetsSection() {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const settingsCurrency = useSettings((s) => s.currency);
  const defaultCurrency: CurrencyCode = isCurrencyCode(settingsCurrency) ? settingsCurrency : 'CUP';
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [editing, setEditing] = useState<Category | null>(null);
  const [amountText, setAmountText] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<Category | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const monthKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  })();

  const reload = () => {
    Promise.all([listCategories(), listBudgets(), listAllTransactions()])
      .then(([c, b, t]) => {
        setCategories(c);
        setBudgets(b);
        setTxs(t);
        setActionError(null);
      })
      .catch(() => setActionError('No se pudieron cargar los presupuestos.'));
  };
  useEffect(reload, []);

  const budgetFor = (categoryId: string) => budgets.find((b) => b.categoryId === categoryId);
  const spentIn = (categoryId: string, currency: CurrencyCode) =>
    txs
      .filter(
        (t) =>
          t.kind === 'expense' &&
          t.categoryId === categoryId &&
          t.currency === currency &&
          monthOf(t.date) === monthKey
      )
      .reduce((sum, t) => sum + t.amountCents, 0);

  const openEdit = (cat: Category) => {
    const b = budgetFor(cat.id);
    setAmountText(
      b ? `${Math.floor(b.monthlyCents / 100)},${String(b.monthlyCents % 100).padStart(2, '0')}` : ''
    );
    setBudgetCurrency(b ? b.currency : defaultCurrency);
    setSaveError(null);
    setEditing(cat);
  };

  const save = async () => {
    if (!editing) return;
    setSaveError(null);
    const cents = amountText.trim() ? parseAmountToCents(amountText) : null;
    if (amountText.trim() && cents === null) {
      setSaveError('Importe inválido. Usa por ejemplo 200,00.');
      return;
    }
    if (cents === null) {
      if (budgetFor(editing.id)) {
        setConfirmRemove(editing);
      } else {
        setEditing(null);
      }
      return;
    }
    try {
      await setBudget(editing.id, cents, budgetCurrency);
      setEditing(null);
      reload();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  const expenseCategories = categories.filter((c) => c.kind === 'expense');
  const withBudget = expenseCategories.filter((c) => budgetFor(c.id));
  const withoutBudget = expenseCategories.filter((c) => !budgetFor(c.id));

  const row = (cat: Category) => {
    const b = budgetFor(cat.id);
    const spent = b ? spentIn(cat.id, b.currency) : 0;
    const { pct, state } = b ? budgetProgress(spent, b.monthlyCents) : { pct: 0, state: 'ok' as const };
    const barColor = state === 'over' ? colors.danger : state === 'warn' ? colors.warning : colors.success;
    return (
      <View key={cat.id} style={{ paddingHorizontal: spacing.xl, paddingVertical: spacing.sm + 2, gap: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md }}>
          <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>
            {cat.name}
          </Text>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.textSecondary }}>
            {b ? `${formatCents(spent, b.currency)} / ${formatCents(b.monthlyCents, b.currency)}` : 'Sin presupuesto'}
          </Text>
        </View>
        {b ? (
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt, overflow: 'hidden' }}>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: barColor, width: `${Math.min(pct, 1) * 100}%` }} />
          </View>
        ) : null}
        <QuietButton label={b ? 'Cambiar presupuesto' : 'Crear presupuesto'} onPress={() => openEdit(cat)} />
      </View>
    );
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl, gap: spacing.sm }}>
        {actionError ? (
          <Text
            style={{
              paddingHorizontal: spacing.xl,
              paddingTop: spacing.sm,
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.callout,
              color: colors.danger,
            }}
          >
            {actionError}
          </Text>
        ) : null}
        {withBudget.map(row)}
        {withoutBudget.map(row)}
        {expenseCategories.length === 0 ? (
          <Text
            style={{
              paddingHorizontal: spacing.xl,
              fontFamily: fonts.display.italic,
              fontSize: fontSizes.subheading,
              color: colors.textTertiary,
            }}
          >
            Crea primero una categoría de gasto.
          </Text>
        ) : null}
      </ScrollView>
      <Sheet visible={editing !== null} title={`Presupuesto · ${editing?.name ?? ''}`} onClose={() => setEditing(null)}>
        <View style={{ gap: spacing.lg }}>
          <Field
            label="Límite mensual"
            value={amountText}
            onChangeText={setAmountText}
            placeholder="p. ej. 200,00 (vacío = quitar)"
            keyboardType="decimal-pad"
            maxLength={14}
          />
          <View style={{ gap: spacing.sm }}>
            <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
              Moneda del límite
            </Text>
            <Segmented
              options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              value={budgetCurrency}
              onChange={(v) => setBudgetCurrency(v as CurrencyCode)}
            />
          </View>
          {saveError ? (
            <Text style={{ fontFamily: fonts.body.medium, fontSize: 13, color: colors.danger }}>
              {saveError}
            </Text>
          ) : null}
          <PrimaryButton label="Guardar" onPress={save} />
        </View>
      </Sheet>
      <ConfirmDialog
        visible={confirmRemove !== null}
        title="Quitar presupuesto"
        message={`«${confirmRemove?.name ?? ''}» dejará de tener un límite mensual. Los movimientos ya registrados no se tocan.`}
        onCancel={() => setConfirmRemove(null)}
        onConfirm={async () => {
          const target = confirmRemove;
          setConfirmRemove(null);
          if (!target) return;
          try {
            await setBudget(target.id, null);
            setEditing(null);
            reload();
          } catch (e) {
            setActionError(e instanceof Error ? e.message : 'No se pudo quitar el presupuesto.');
          }
        }}
      />
    </>
  );
}
