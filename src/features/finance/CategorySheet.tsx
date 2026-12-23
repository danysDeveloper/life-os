import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { createCategory, updateCategory } from '../../db/financeRepos';
import type { Category, CategoryKind } from '../../db/types';
import { Field, PrimaryButton, Segmented, Sheet } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { ICON_CHOICES } from './constants';

export function CategorySheet({
  category,
  defaultKind,
  visible,
  lockKind = false,
  onClose,
  onSaved,
}: {
  category: Category | null;
  defaultKind: CategoryKind;
  visible: boolean;
  lockKind?: boolean;
  onClose: () => void;
  onSaved: (category: Category) => void;
}) {
  const { colors, fonts, fontSizes, radii, spacing, habitPalette } = useTheme();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<CategoryKind>('expense');
  const [color, setColor] = useState(habitPalette[0]);
  const [icon, setIcon] = useState<string>(ICON_CHOICES[0]);
  const [saveError, setSaveError] = useState<string | null>(null);

  const formKey = visible ? (category?.id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState<string | null>(null);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey !== null) {
      setName(category?.name ?? '');
      setKind(category?.kind ?? defaultKind);
      setColor(category?.color ?? habitPalette[0]);
      setIcon(category?.icon ?? ICON_CHOICES[0]);
      setSaveError(null);
    }
  }

  const save = async () => {
    setSaveError(null);
    if (!name.trim()) {
      setSaveError('La categoría necesita un nombre.');
      return;
    }
    try {
      const input = { name: name.trim(), kind, color, icon };
      if (category) {
        await updateCategory(category.id, input);
        onSaved({ ...category, ...input });
      } else {
        onSaved(await createCategory(input));
      }
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'error desconocido');
    }
  };

  return (
    <Sheet visible={visible} title={category ? 'Editar categoría' : 'Nueva categoría'} onClose={onClose}>
      <ScrollView contentContainerStyle={{ gap: spacing.lg, paddingBottom: spacing.sm }}>
        <Field label="Nombre" value={name} onChangeText={setName} placeholder="Comida, salario…" maxLength={24} />
        {lockKind ? null : (
          <View style={{ gap: spacing.sm }}>
            <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
              Tipo
            </Text>
            <Segmented
              options={[
                { value: 'expense', label: 'Gasto' },
                { value: 'income', label: 'Ingreso' },
              ]}
              value={kind}
              onChange={(v) => setKind(v as CategoryKind)}
            />
          </View>
        )}
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
            Color
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            {habitPalette.map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityLabel={`Color ${c}`}
                onPress={() => {
                  Haptics.selectionAsync();
                  setColor(c);
                }}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 15,
                  backgroundColor: c,
                  borderWidth: 2,
                  borderColor: color === c ? colors.text : 'transparent',
                }}
              />
            ))}
          </View>
        </View>
        <View style={{ gap: spacing.sm }}>
          <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.caption, color: colors.textSecondary, letterSpacing: 1.4, textTransform: 'uppercase' }}>
            Icono
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {ICON_CHOICES.map((ic) => (
              <Pressable
                key={ic}
                accessibilityRole="button"
                accessibilityLabel={`Icono ${ic}`}
                onPress={() => {
                  Haptics.selectionAsync();
                  setIcon(ic);
                }}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: radii.md,
                  backgroundColor: icon === ic ? colors.accentSoft : colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: icon === ic ? colors.accent : colors.hairline,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Feather
                  name={ic}
                  size={17}
                  color={icon === ic ? colors.accentText : colors.textSecondary}
                />
              </Pressable>
            ))}
          </View>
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
