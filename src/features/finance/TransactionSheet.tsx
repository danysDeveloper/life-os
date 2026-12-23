import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { addDays, format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import {
  createCategory,
  createTransaction,
  deleteCategory,
  deleteTransaction,
  listAccounts,
  listCategories,
  updateTransaction,
} from '../../db/financeRepos';
import type { Account, Category, CurrencyCode, Transaction, TransactionKind } from '../../db/types';
import { ConfirmDialog, Field, IconButton, PrimaryButton, QuietButton, Segmented, Sheet } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { useSettings } from '../../store/settings';
import { CURRENCIES, isCurrencyCode, isValidDateKey, parseAmountToCents } from './money';
import { ICON_CHOICES, PRESET_CATEGORY_IDS } from './constants';

type Props = {
  tx: Transaction | null;
  visible: boolean;
  defaultDate: string;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
};

const offsetKey = (offsetDays: number): string => format(addDays(new Date(), offsetDays), 'yyyy-MM-dd');

const centsToText = (cents: number): string =>
  `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;

export function TransactionSheet({ tx, visible, defaultDate, onClose, onSaved, onDeleted }: Props) {
  const { colors, fonts, fontSizes, radii, spacing, habitPalette } = useTheme();
  const settingsCurrency = useSettings((s) => s.currency);
  const defaultCurrency: CurrencyCode = isCurrencyCode(settingsCurrency) ? settingsCurrency : 'CUP';
  const [kind, setKind] = useState<TransactionKind>('expense');
  const [amountText, setAmountText] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [accountId, setAccountId] = useState('cash');
  const [toAccountId, setToAccountId] = useState<string | null>(null);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [dateText, setDateText] = useState(defaultDate);
  const [note, setNote] = useState('');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [confirmDelCat, setConfirmDelCat] = useState<Category | null>(null);

  const formKey = visible ? (tx?.id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState<string | null>(null);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey !== null) {
      setKind(tx?.kind ?? 'expense');
      setAmountText(tx ? centsToText(tx.amountCents) : '');
      setCurrency(tx ? (isCurrencyCode(tx.currency) ? tx.currency : 'CUP') : defaultCurrency);
      setAccountId(tx?.accountId ?? 'cash');
      setToAccountId(tx?.toAccountId ?? null);
      setCategoryId(tx?.categoryId ?? null);
      setDateText(tx?.date ?? defaultDate);
      setNote(tx?.note ?? '');
      setSaveError(null);
      setConfirmDeleteOpen(false);
      setAddingCat(false);
      setNewCatName('');
    }
  }

  useEffect(() => {
    if (!visible) return;
    (async () => {
      const [a, c] = await Promise.all([listAccounts(), listCategories()]);
      setAccounts(a);
      setCategories(c);
    })();
  }, [visible]);

  const changeKind = (k: TransactionKind) => {
    setKind(k);
    if (categoryId) {
      const cat = categories.find((c) => c.id === categoryId);
      if (k === 'transfer' || (cat && cat.kind !== k)) setCategoryId(null);
    }
    if (k !== 'transfer') setToAccountId(null);
  };

  const createNewCategory = async () => {
    const name = newCatName.trim();
    if (!name) {
      setSaveError('La categoría necesita un nombre.');
      return;
    }
    try {
      const created = await createCategory({
        name,
        kind: kind === 'income' ? 'income' : 'expense',
        color: habitPalette[0],
        icon: ICON_CHOICES[0],
      });
      setNewCatName('');
      setAddingCat(false);
      setSaveError(null);
      const cats = await listCategories();
      setCategories(cats);
      setCategoryId(created.id);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  const label = (text: string) => (
    <Text
      style={{
        fontFamily: fonts.body.medium,
        fontSize: fontSizes.caption,
        color: colors.textSecondary,
        letterSpacing: 1.4,
        textTransform: 'uppercase',
      }}
    >
      {text}
    </Text>
  );

  const chip = (key: string, text: string, selected: boolean, onPress: () => void, icon?: string, color?: string) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderWidth: 1,
        borderColor: selected ? color ?? colors.accent : colors.hairline,
        backgroundColor: selected ? colors.accentSoft : 'transparent',
        borderRadius: radii.pill,
        paddingHorizontal: spacing.md,
        paddingVertical: spacing.sm - 2,
      }}
    >
      {icon ? (
        <Feather
          name={icon as React.ComponentProps<typeof Feather>['name']}
          size={12}
          color={selected ? color ?? colors.accentText : colors.textTertiary}
        />
      ) : null}
      <Text
        style={{
          fontFamily: selected ? fonts.body.semibold : fonts.body.regular,
          fontSize: fontSizes.callout,
          color: selected ? colors.text : colors.textSecondary,
        }}
      >
        {text}
      </Text>
    </Pressable>
  );

  const save = async () => {
    setSaveError(null);
    const cents = parseAmountToCents(amountText);
    if (cents === null) {
      setSaveError('Importe inválido. Usa por ejemplo 12,50.');
      return;
    }
    if (!isValidDateKey(dateText)) {
      setSaveError('Fecha inválida. Usa el formato AAAA-MM-DD.');
      return;
    }
    if (!accountId || (kind === 'transfer' && (!toAccountId || toAccountId === accountId))) {
      setSaveError(kind === 'transfer' ? 'Elige una cuenta de destino distinta.' : 'Elige una cuenta.');
      return;
    }
    try {
      const input = {
        kind,
        accountId,
        toAccountId: kind === 'transfer' ? toAccountId : null,
        categoryId: kind === 'transfer' ? null : categoryId,
        amountCents: cents,
        currency,
        note: note.trim() || null,
        date: dateText,
      };
      if (tx) await updateTransaction(tx.id, input);
      else await createTransaction(input);
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  const visibleCategories = categories.filter((c) => c.kind === kind);
  const isTransfer = kind === 'transfer';

  return (
    <>
      <Sheet visible={visible} title={tx ? 'Editar movimiento' : 'Nuevo movimiento'} onClose={onClose}>
        <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.sm }}>
          <Segmented
            options={[
              { value: 'expense', label: 'Gasto' },
              { value: 'income', label: 'Ingreso' },
              { value: 'transfer', label: 'Transferencia' },
            ]}
            value={kind}
            onChange={(v) => changeKind(v as TransactionKind)}
            colorFor={(v) => (v === 'expense' ? colors.danger : v === 'income' ? colors.success : undefined)}
          />
          <Field
            label="Importe"
            value={amountText}
            onChangeText={setAmountText}
            placeholder="0,00"
            keyboardType="decimal-pad"
            maxLength={14}
          />
          <View style={{ gap: spacing.sm }}>
            {label('Moneda')}
            <Segmented
              options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              value={currency}
              onChange={(v) => setCurrency(v as CurrencyCode)}
            />
          </View>
          <View style={{ gap: spacing.sm }}>
            {label(isTransfer ? 'Desde' : 'Cuenta')}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, alignItems: 'center' }}>
              {accounts.map((a) =>
                chip(a.id, a.name, accountId === a.id, () => setAccountId(a.id))
              )}
            </ScrollView>
          </View>
          {isTransfer ? (
            <View style={{ gap: spacing.sm }}>
              {label('Hacia')}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, alignItems: 'center' }}>
                {accounts
                  .filter((a) => a.id !== accountId)
                  .map((a) =>
                    chip(a.id, a.name, toAccountId === a.id, () => setToAccountId(a.id))
                  )}
              </ScrollView>
            </View>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {label('Categoría')}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {chip('none', 'Sin categoría', categoryId === null, () => setCategoryId(null))}
                {visibleCategories.map((c) => (
                  <View key={c.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    {chip(c.id, c.name, categoryId === c.id, () => setCategoryId(c.id), c.icon, c.color)}
                    {!PRESET_CATEGORY_IDS.includes(c.id) ? (
                      <IconButton
                        name="trash-2"
                        size={16}
                        color={colors.danger}
                        onPress={() => setConfirmDelCat(c)}
                        label={`Eliminar ${c.name}`}
                      />
                    ) : null}
                  </View>
                ))}
                {chip('new-cat', 'Nueva categoría', false, () => setAddingCat(true))}
              </View>
              {addingCat ? (
                <View style={{ gap: spacing.sm }}>
                  <Field
                    label="Nombre"
                    value={newCatName}
                    onChangeText={setNewCatName}
                    placeholder="Ej: Suscripciones"
                    maxLength={24}
                  />
                  <PrimaryButton label="Crear" onPress={createNewCategory} />
                </View>
              ) : null}
            </View>
          )}
          <View style={{ gap: spacing.sm }}>
            {label('Fecha')}
            <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'center' }}>
              {chip('today', 'Hoy', dateText === offsetKey(0), () => setDateText(offsetKey(0)))}
              {chip('yesterday', 'Ayer', dateText === offsetKey(-1), () => setDateText(offsetKey(-1)))}
              <View style={{ flex: 1 }}>
                <Field label="" value={dateText} onChangeText={setDateText} placeholder="AAAA-MM-DD" maxLength={10} />
              </View>
            </View>
          </View>
          <Field label="Nota" value={note} onChangeText={setNote} placeholder="Opcional" maxLength={120} />
          {saveError ? (
            <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.danger }}>
              No se pudo guardar: {saveError}
            </Text>
          ) : null}
          <PrimaryButton label="Guardar" onPress={save} />
          {tx ? <QuietButton label="Eliminar movimiento" color={colors.danger} onPress={() => setConfirmDeleteOpen(true)} /> : null}
        </ScrollView>
      </Sheet>
      <ConfirmDialog
        visible={confirmDeleteOpen}
        title="Eliminar movimiento"
        message="El movimiento se borrará y los balances se recalcularán. Si venía de una regla recurrente, no se volverá a generar ese día."
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          setConfirmDeleteOpen(false);
          if (!tx) return;
          try {
            await deleteTransaction(tx.id);
            onDeleted();
          } catch (e) {
            setSaveError(e instanceof Error ? e.message : 'No se pudo eliminar el movimiento.');
          }
        }}
      />
      <ConfirmDialog
        visible={confirmDelCat !== null}
        title={`Eliminar «${confirmDelCat?.name ?? ''}»`}
        message="Los movimientos con esta categoría se conservarán y quedarán como «Sin categoría». Sus presupuestos y reglas recurrentes perderán la categoría."
        onCancel={() => setConfirmDelCat(null)}
        onConfirm={async () => {
          setConfirmDelCat(null);
          if (!confirmDelCat) return;
          try {
            await deleteCategory(confirmDelCat.id);
            const cats = await listCategories();
            setCategories(cats);
            if (categoryId === confirmDelCat.id) setCategoryId(null);
          } catch (e) {
            setSaveError(e instanceof Error ? e.message : 'No se pudo eliminar la categoría.');
          }
        }}
      />
    </>
  );
}
