import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import {
  createDebt,
  deleteDebt,
  listDebts,
  setDebtSettled,
  updateDebt,
} from '../../db/financeRepos';
import type { CurrencyCode, Debt, DebtDirection } from '../../db/types';
import {
  AddRow,
  ConfirmDialog,
  Field,
  IconButton,
  PrimaryButton,
  Screen,
  SectionLabel,
  Segmented,
  Sheet,
} from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { useSettings } from '../../store/settings';
import { CURRENCIES, formatCents, isCurrencyCode, parseAmountToCents } from './money';

function DebtForm({
  debt,
  visible,
  onClose,
  onSaved,
}: {
  debt: Debt | null;
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors, fontSizes, fonts, spacing } = useTheme();
  const settingsCurrency = useSettings((s) => s.currency);
  const defaultCurrency: CurrencyCode = isCurrencyCode(settingsCurrency) ? settingsCurrency : 'CUP';
  const [person, setPerson] = useState('');
  const [direction, setDirection] = useState<DebtDirection>('lent');
  const [amountText, setAmountText] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>(defaultCurrency);
  const [note, setNote] = useState('');
  const [saveError, setSaveError] = useState<string | null>(null);

  const formKey = visible ? (debt?.id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState<string | null>(null);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey !== null) {
      setPerson(debt?.person ?? '');
      setDirection(debt?.direction ?? 'lent');
      setAmountText(
        debt ? `${Math.floor(debt.amountCents / 100)},${String(debt.amountCents % 100).padStart(2, '0')}` : ''
      );
      setCurrency(debt ? (isCurrencyCode(debt.currency) ? debt.currency : 'CUP') : defaultCurrency);
      setNote(debt?.note ?? '');
      setSaveError(null);
    }
  }

  const save = async () => {
    setSaveError(null);
    if (!person.trim()) {
      setSaveError('Indica el nombre de la persona.');
      return;
    }
    const cents = parseAmountToCents(amountText);
    if (cents === null) {
      setSaveError('Importe inválido. Usa por ejemplo 20,00.');
      return;
    }
    try {
      const input = { person: person.trim(), direction, amountCents: cents, currency, note: note.trim() || null };
      if (debt) await updateDebt(debt.id, input);
      else await createDebt(input);
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  return (
    <Sheet visible={visible} title={debt ? 'Editar deuda' : 'Nueva deuda'} onClose={onClose}>
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.sm }}>
        <Field label="Persona" value={person} onChangeText={setPerson} placeholder="Nombre" maxLength={40} />
        <Segmented
          options={[
            { value: 'lent', label: 'Me deben' },
            { value: 'owed', label: 'Debo' },
          ]}
          value={direction}
          onChange={(v) => setDirection(v as DebtDirection)}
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
        <Field label="Nota" value={note} onChangeText={setNote} placeholder="Opcional" maxLength={120} />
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

export function DebtsScreen() {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const router = useRouter();
  const [debts, setDebts] = useState<Debt[]>([]);
  const [editing, setEditing] = useState<Debt | 'new' | null>(null);
  const [confirmDel, setConfirmDel] = useState<Debt | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reload = () => {
    listDebts()
      .then((d) => {
        setDebts(d);
        setActionError(null);
      })
      .catch(() => setActionError('No se pudieron cargar las deudas.'));
  };
  useEffect(reload, []);

  const pending = debts.filter((d) => !d.settledAt);
  const settled = debts.filter((d) => d.settledAt);

  const row = (d: Debt) => (
    <View
      key={d.id}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.md,
      }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          Haptics.selectionAsync();
          setEditing(d);
        }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, flex: 1 }}
      >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          backgroundColor: d.settledAt ? colors.surfaceAlt : d.direction === 'lent' ? colors.successSoft : colors.dangerSoft,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Feather
          name={d.direction === 'lent' ? 'arrow-up-right' : 'arrow-down-left'}
          size={15}
          color={d.settledAt ? colors.textTertiary : d.direction === 'lent' ? colors.success : colors.danger}
        />
      </View>
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: fonts.body.regular,
            fontSize: fontSizes.body,
            color: d.settledAt ? colors.textTertiary : colors.text,
            textDecorationLine: d.settledAt ? 'line-through' : 'none',
          }}
        >
          {d.person}
        </Text>
        {d.note ? (
          <Text numberOfLines={1} style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
            {d.note}
          </Text>
        ) : null}
      </View>
      <Text
        style={{
          fontFamily: fonts.body.medium,
          fontSize: fontSizes.callout,
          color: d.settledAt ? colors.textTertiary : d.direction === 'lent' ? colors.success : colors.danger,
        }}
      >
        {formatCents(d.amountCents, d.currency)}
      </Text>
      </Pressable>
      <IconButton
        name={d.settledAt ? 'rotate-ccw' : 'check-circle'}
        size={18}
        color={d.settledAt ? colors.textTertiary : colors.success}
        label={d.settledAt ? 'Reabrir deuda' : 'Marcar saldada'}
        onPress={async () => {
          Haptics.selectionAsync();
          try {
            await setDebtSettled(d.id, !d.settledAt);
            reload();
          } catch (e) {
            setActionError(e instanceof Error ? e.message : 'No se pudo actualizar la deuda.');
          }
        }}
      />
      <IconButton
        name="trash-2"
        size={16}
        color={colors.danger}
        onPress={() => {
          Haptics.selectionAsync();
          setConfirmDel(d);
        }}
      />
    </View>
  );

  return (
    <Screen>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.lg,
          paddingBottom: spacing.sm,
        }}
      >
        <IconButton name="chevron-left" label="Volver" onPress={() => router.back()} />
        <Text style={{ fontFamily: fonts.display.medium, fontSize: fontSizes.heading, color: colors.text }}>
          Deudas
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl }}>
        <SectionLabel label="Pendientes" count={pending.length} />
        {pending.length === 0 ? (
          <Text
            style={{
              paddingHorizontal: spacing.xl,
              fontFamily: fonts.display.italic,
              fontSize: fontSizes.subheading,
              color: colors.textTertiary,
            }}
          >
            Nadie te debe nada (ni tú a nadie).
          </Text>
        ) : (
          pending.map(row)
        )}
        {settled.length > 0 ? (
          <>
            <SectionLabel label="Saldadas" count={settled.length} />
            {settled.map(row)}
          </>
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
        <AddRow label="Añadir deuda" onPress={() => setEditing('new')} />
      </ScrollView>
      <DebtForm
        debt={editing === 'new' ? null : editing}
        visible={editing !== null}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          reload();
        }}
      />
      <ConfirmDialog
        visible={confirmDel !== null}
        title="Eliminar deuda"
        message={`Se borrará el registro con ${confirmDel?.person ?? ''}. Esta acción no se puede deshacer.`}
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => {
          const target = confirmDel;
          setConfirmDel(null);
          if (!target) return;
          try {
            await deleteDebt(target.id);
            reload();
          } catch (e) {
            setActionError(e instanceof Error ? e.message : 'No se pudo eliminar la deuda.');
          }
        }}
      />
    </Screen>
  );
}
