import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { deleteCategory, listCategories } from '../../../db/financeRepos';
import type { Category, CategoryKind } from '../../../db/types';
import { AddRow, ConfirmDialog, IconButton, Segmented } from '../../../components/ui';
import { useTheme } from '../../../theme/ThemeContext';
import { CategorySheet } from '../CategorySheet';

export function CategoriesSection() {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const [categories, setCategories] = useState<Category[]>([]);
  const [filter, setFilter] = useState<CategoryKind>('expense');
  const [editing, setEditing] = useState<Category | 'new' | null>(null);
  const [confirmDel, setConfirmDel] = useState<Category | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const reload = () => {
    listCategories()
      .then((c) => {
        setCategories(c);
        setActionError(null);
      })
      .catch(() => setActionError('No se pudieron cargar las categorías.'));
  };
  useEffect(reload, []);

  const visible = categories.filter((c) => c.kind === filter);

  return (
    <>
      <View style={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.sm }}>
        <Segmented
          options={[
            { value: 'expense', label: 'Gastos' },
            { value: 'income', label: 'Ingresos' },
          ]}
          value={filter}
          onChange={(v) => setFilter(v as CategoryKind)}
        />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl }}>
        {visible.map((c) => (
          <View
            key={c.id}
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
                name={c.icon as React.ComponentProps<typeof Feather>['name']}
                size={15}
                color={c.color}
              />
            </View>
            <Text style={{ flex: 1, fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>
              {c.name}
            </Text>
            <IconButton
              name="edit-2"
              size={16}
              onPress={() => {
                Haptics.selectionAsync();
                setEditing(c);
              }}
            />
            <IconButton
              name="trash-2"
              size={16}
              color={colors.danger}
              onPress={() => {
                Haptics.selectionAsync();
                setConfirmDel(c);
              }}
            />
          </View>
        ))}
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
        <AddRow label="Añadir categoría" onPress={() => setEditing('new')} />
      </ScrollView>
      <CategorySheet
        category={editing === 'new' ? null : editing}
        defaultKind={filter}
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
        message="Los movimientos con esta categoría se conservarán y quedarán como «Sin categoría». Sus presupuestos y reglas recurrentes perderán la categoría."
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => {
          const target = confirmDel;
          setConfirmDel(null);
          if (!target) return;
          try {
            await deleteCategory(target.id);
            reload();
          } catch (e) {
            setActionError(e instanceof Error ? e.message : 'No se pudo eliminar la categoría.');
          }
        }}
      />
    </>
  );
}
