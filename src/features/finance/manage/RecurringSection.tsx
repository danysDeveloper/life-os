import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import {
  createRecurring,
  deleteRecurring,
  listAccounts,
  listCategories,
  listRecurring,
  updateRecurring,
} from '../../../db/financeRepos';
import type { Account, Category, CategoryKind, CurrencyCode, Recurring } from '../../../db/types';
import { AddRow, ConfirmDialog, Field, IconButton, PrimaryButton, Segmented, Sheet } from '../../../components/ui';
import { useTheme } from '../../../theme/ThemeContext';
import { useSettings } from '../../../store/settings';
import { CURRENCIES, formatCents, isCurrencyCode, parseAmountToCents } from '../money';

function RecurringForm({
  rule,
  visible,
  accounts,
  categories,
  onClose,
  onSaved,
}: {
  rule: Recurring | null;
  visible: boolean;
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  const settingsCurrency = useSettings((s) => s.currency);
  const defaultCurrency: CurrencyCode = isCurrencyCode(settingsCurrency) ? settingsCurrency : 'CUP';
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [accountId, setAccountId] = useState('cash');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [dayText, setDayText] = useState('1');
  const [active, setActive] = useState(true);
  const [saveError, setSaveError] = useState<string | null>(null);

  const formKey = visible ? (rule?.id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState<string | null>(null);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey !== null) {
      setTitle(rule?.title ?? '');
      setKind(rule?.kind ?? 'expense');
      setAccountId(rule?.accountId ?? 'cash');
      setCategoryId(rule?.categoryId ?? null);
      setAmountText(
        rule ? `${Math.floor(rule.amountCents / 100)},${String(rule.amountCents % 100).padStart(2, '0')}` : ''
      );
      setCurrency(rule ? (isCurrencyCode(rule.currency) ? rule.currency : 'CUP') : defaultCurrency);
      setDayText(rule ? String(rule.dayOfMonth) : '1');
      setActive(rule?.active ?? true);
      setSaveError(null);
    }
  }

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
    if (!title.trim()) {
      setSaveError('La regla necesita un título.');
      return;
    }
    const cents = parseAmountToCents(amountText);
    if (cents === null) {
      setSaveError('Importe inválido. Usa por ejemplo 39,99.');
      return;
    }
    const day = Number.parseInt(dayText, 10);
    if (!Number.isInteger(day) || day < 1 || day > 28) {
      setSaveError('El día debe ser un número entre 1 y 28.');
      return;
    }
    try {
      const input = {
        title: title.trim(),
        kind,
        accountId,
        categoryId: kind === 'income' && !categoryId ? null : categoryId,
        amountCents: cents,
        currency,
        dayOfMonth: day,
        active,
      };
      if (rule) await updateRecurring(rule.id, input);
      else await createRecurring(input);
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  const visibleCategories = categories.filter((c) => c.kind === kind);

  return (
    <Sheet visible={visible} title={rule ? 'Editar regla' : 'Nueva regla recurrente'} onClose={onClose}>
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.sm }}>
        <Field label="Título" value={title} onChangeText={setTitle} placeholder="Alquiler, nómina, Netflix…" maxLength={40} />
        <Segmented
          options={[
            { value: 'expense', label: 'Gasto' },
            { value: 'income', label: 'Ingreso' },
          ]}
          value={kind}
          onChange={(v) => {
            setKind(v as CategoryKind);
            setCategoryId(null);
          }}
        />
        <Field label="Importe" value={amountText} onChangeText={setAmountText} placeholder="0,00" keyboardType="decimal-pad" maxLength={14} />
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
            Moneda
          </Text>
          <Segmented
            options={CURRENCIES.map((c) => ({ value: c, label: c }))}
            value={currency}
            onChange={(v) => setCurrency(v as CurrencyCode)}
          />
        </View>
        <Field label="Día del mes (1–28)" value={dayText} onChangeText={setDayText} placeholder="1" keyboardType="number-pad" maxLength={2} />
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
            Cuenta
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: spacing.sm, alignItems: 'center' }}>
            {accounts.map((a) => chip(a.id, a.name, accountId === a.id, () => setAccountId(a.id)))}
          </ScrollView>
        </View>
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
            Categoría
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {chip('none', 'Sin categoría', categoryId === null, () => setCategoryId(null))}
            {visibleCategories.map((c) =>
              chip(c.id, c.name, categoryId === c.id, () => setCategoryId(c.id), c.icon, c.color)
            )}
          </View>
        </View>
        <Segmented
          options={[
            { value: 'active', label: 'Activa' },
            { value: 'paused', label: 'Pausada' },
          ]}
          value={active ? 'active' : 'paused'}
          onChange={(v) => setActive(v === 'active')}
        />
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

export function RecurringSection() {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const [rules, setRules] = useState<Recurring[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [editing, setEditing] = useState<Recurring | 'new' | null>(null);
  const [confirmDel, setConfirmDel] = useState<Recurring | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reload = () => {
    Promise.all([listRecurring(), listAccounts(), listCategories()])
      .then(([r, a, c]) => {
        setRules(r);
        setAccounts(a);
        setCategories(c);
        setActionError(null);
      })
      .catch(() => setActionError('No se pudieron cargar las reglas.'));
  };
  useEffect(reload, []);

  const accountName = (id: string) => accounts.find((a) => a.id === id)?.name ?? '—';
  const categoryName = (id: string | null) =>
    id ? categories.find((c) => c.id === id)?.name ?? 'Sin categoría' : 'Sin categoría';

  return (
    <>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl }}>
        {rules.map((r) => (
          <View
            key={r.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingHorizontal: spacing.xl,
              paddingVertical: spacing.md,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontFamily: fonts.body.regular,
                  fontSize: fontSizes.body,
                  color: r.active ? colors.text : colors.textTertiary,
                }}
              >
                {r.title}
              </Text>
              <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
                día {r.dayOfMonth} · {r.kind === 'expense' ? 'gasto' : 'ingreso'} · {accountName(r.accountId)} · {categoryName(r.categoryId)}
              </Text>
            </View>
            <Text
              style={{
                fontFamily: fonts.body.medium,
                fontSize: fontSizes.callout,
                color: r.kind === 'expense' ? colors.danger : colors.success,
              }}
            >
              {r.kind === 'expense' ? '−' : '+'} {formatCents(r.amountCents, r.currency)}
            </Text>
            <IconButton
              name={r.active ? 'toggle-right' : 'toggle-left'}
              size={20}
              color={r.active ? colors.success : colors.textTertiary}
              onPress={async () => {
                Haptics.selectionAsync();
                try {
                  await updateRecurring(r.id, { ...r, active: !r.active });
                  reload();
                } catch (e) {
                  setActionError(e instanceof Error ? e.message : 'No se pudo cambiar la regla.');
                }
              }}
            />
            <IconButton
              name="edit-2"
              size={16}
              onPress={() => {
                Haptics.selectionAsync();
                setEditing(r);
              }}
            />
            <IconButton
              name="trash-2"
              size={16}
              color={colors.danger}
              onPress={() => {
                Haptics.selectionAsync();
                setConfirmDel(r);
              }}
            />
          </View>
        ))}
        {rules.length === 0 ? (
          <Text
            style={{
              paddingHorizontal: spacing.xl,
              paddingTop: spacing.lg,
              fontFamily: fonts.display.italic,
              fontSize: fontSizes.subheading,
              color: colors.textTertiary,
              textAlign: 'center',
            }}
          >
            Alquiler, suscripciones, nómina… Crea reglas y aparecerán solas cada mes.
          </Text>
        ) : null}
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
        <AddRow label="Añadir regla" onPress={() => setEditing('new')} />
      </ScrollView>
      <RecurringForm
        rule={editing === 'new' ? null : editing}
        visible={editing !== null}
        accounts={accounts}
        categories={categories}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />
      <ConfirmDialog
        visible={confirmDel !== null}
        title={`Eliminar «${confirmDel?.title ?? ''}»`}
        message="La regla dejará de generar movimientos. Los ya generados se conservan en el historial."
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => {
          const target = confirmDel;
          setConfirmDel(null);
          if (!target) return;
          try {
            await deleteRecurring(target.id);
            reload();
          } catch (e) {
            setActionError(e instanceof Error ? e.message : 'No se pudo eliminar la regla.');
          }
        }}
      />
    </>
  );
}
