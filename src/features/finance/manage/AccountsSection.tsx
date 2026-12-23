import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  createAccount,
  deleteAccount,
  listAccounts,
  listAllTransactions,
  updateAccount,
} from '../../../db/financeRepos';
import type { Account, AccountKind, CurrencyCode, Transaction } from '../../../db/types';
import { AddRow, ConfirmDialog, Field, IconButton, PrimaryButton, Segmented, Sheet } from '../../../components/ui';
import { useTheme } from '../../../theme/ThemeContext';
import { useSettings } from '../../../store/settings';
import { accountBalancesByCurrency } from '../financeMath';
import { CURRENCIES, formatMultiCents, isCurrencyCode, parseAmountToCents } from '../money';
import { ACCOUNT_KIND_ICONS, ACCOUNT_KIND_LABELS } from '../constants';

const KIND_OPTIONS: { value: AccountKind; label: string }[] = [
  { value: 'cash', label: 'Efectivo' },
  { value: 'bank', label: 'Banco' },
  { value: 'card', label: 'Tarjeta' },
  { value: 'other', label: 'Otra' },
];

function AccountForm({
  account,
  visible,
  onClose,
  onSaved,
}: {
  account: Account | null;
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const settingsCurrency = useSettings((s) => s.currency);
  const defaultCurrency: CurrencyCode = isCurrencyCode(settingsCurrency) ? settingsCurrency : 'CUP';
  const [name, setName] = useState('');
  const [kind, setKind] = useState<AccountKind>('cash');
  const [initialText, setInitialText] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [saveError, setSaveError] = useState<string | null>(null);

  const formKey = visible ? (account?.id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState<string | null>(null);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey !== null) {
      setName(account?.name ?? '');
      setKind(account?.kind ?? 'cash');
      setInitialText(account ? `${Math.floor(account.initialBalanceCents / 100)},${String(account.initialBalanceCents % 100).padStart(2, '0')}` : '');
      setCurrency(account ? account.currency : defaultCurrency);
      setSaveError(null);
    }
  }

  const save = async () => {
    setSaveError(null);
    if (!name.trim()) {
      setSaveError('La cuenta necesita un nombre.');
      return;
    }
    const cents = initialText.trim() ? parseAmountToCents(initialText) : 0;
    if (cents === null) {
      setSaveError('Balance inicial inválido. Usa por ejemplo 50,00.');
      return;
    }
    try {
      const input = { name: name.trim(), kind, initialBalanceCents: cents, currency };
      if (account) await updateAccount(account.id, input);
      else await createAccount(input);
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  return (
    <Sheet visible={visible} title={account ? 'Editar cuenta' : 'Nueva cuenta'} onClose={onClose}>
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.sm }}>
        <Field label="Nombre" value={name} onChangeText={setName} placeholder="Banco, tarjeta, ahorro…" maxLength={30} />
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
            Tipo
          </Text>
          <Segmented options={KIND_OPTIONS} value={kind} onChange={(v) => setKind(v as AccountKind)} />
        </View>
        <Field label="Balance inicial" value={initialText} onChangeText={setInitialText} placeholder="0,00" keyboardType="decimal-pad" maxLength={14} />
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
            Moneda del balance inicial
          </Text>
          <Segmented
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
            value={currency}
            onChange={(v) => setCurrency(v as CurrencyCode)}
          />
        </View>
        {saveError ? (
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.danger }}>
            No se pudo guardar: {saveError}
          </Text>
        ) : null}
        <PrimaryButton label="Guardar" onPress={save} />
      </ScrollView>
    </Sheet>
  );
}

export function AccountsSection() {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const settingsCurrency = useSettings((s) => s.currency);
  const defaultCurrency: CurrencyCode = isCurrencyCode(settingsCurrency) ? settingsCurrency : 'CUP';
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [txs, setTxs] = useState<Transaction[]>([]);
  const [editing, setEditing] = useState<Account | 'new' | null>(null);
  const [confirmDel, setConfirmDel] = useState<Account | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reload = () => {
    Promise.all([listAccounts(), listAllTransactions()])
      .then(([a, t]) => {
        setAccounts(a);
        setTxs(t);
        setActionError(null);
      })
      .catch(() => setActionError('No se pudieron cargar las cuentas.'));
  };
  useEffect(reload, []);

  const movementCount = (id: string) =>
    txs.filter((t) => t.accountId === id || t.toAccountId === id).length;

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl }}>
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
                <Feather name={ACCOUNT_KIND_ICONS[a.kind]} size={15} color={colors.textSecondary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>
                  {a.name}
                </Text>
                <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
                  {ACCOUNT_KIND_LABELS[a.kind]} · {movementCount(a.id)} movimientos
                </Text>
              </View>
              <Text
                style={{
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.callout,
                  color: anyNegative ? colors.danger : colors.text,
                }}
              >
                {formatMultiCents(balances, defaultCurrency)}
              </Text>
              <IconButton
                name="edit-2"
                size={16}
                onPress={() => {
                  Haptics.selectionAsync();
                  setEditing(a);
                }}
              />
              <IconButton
                name="trash-2"
                size={16}
                color={colors.danger}
                onPress={() => {
                  Haptics.selectionAsync();
                  setConfirmDel(a);
                }}
              />
            </View>
          );
        })}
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
        <AddRow label="Añadir cuenta" onPress={() => setEditing('new')} />
      </ScrollView>
      <AccountForm
        account={editing === 'new' ? null : editing}
        visible={editing !== null}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />
      <ConfirmDialog
        visible={confirmDel !== null}
        title={`Eliminar «${confirmDel?.name ?? ''}»`}
        message={`Se borrarán también sus ${movementCount(confirmDel?.id ?? '')} movimientos y las reglas recurrentes asociadas. Esta acción no se puede deshacer.`}
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => {
          const target = confirmDel;
          setConfirmDel(null);
          if (!target) return;
          try {
            await deleteAccount(target.id);
            reload();
          } catch (e) {
            setActionError(e instanceof Error ? e.message : 'No se pudo eliminar la cuenta.');
          }
        }}
      />
    </>
  );
}
