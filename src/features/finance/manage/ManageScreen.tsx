import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { IconButton, Screen } from '../../../components/ui';
import { useTheme } from '../../../theme/ThemeContext';
import { AccountsSection } from './AccountsSection';
import { CategoriesSection } from './CategoriesSection';
import { BudgetsSection } from './BudgetsSection';
import { RecurringSection } from './RecurringSection';

type SectionKey = 'accounts' | 'categories' | 'budgets' | 'recurring';

const SECTIONS: { key: SectionKey; label: string; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { key: 'accounts', label: 'Cuentas', icon: 'credit-card' },
  { key: 'categories', label: 'Categorías', icon: 'tag' },
  { key: 'budgets', label: 'Presupuestos', icon: 'pie-chart' },
  { key: 'recurring', label: 'Recurrentes', icon: 'repeat' },
];

export function ManageScreen() {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  const router = useRouter();
  const [section, setSection] = useState<SectionKey>('accounts');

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
          Gestionar dinero
        </Text>
      </View>
      <View
        style={{
          flexDirection: 'row',
          gap: spacing.sm,
          paddingHorizontal: spacing.xl,
          paddingBottom: spacing.md,
          flexWrap: 'wrap',
        }}
      >
        {SECTIONS.map((s) => {
          const selected = section === s.key;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="button"
              onPress={() => {
                Haptics.selectionAsync();
                setSection(s.key);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderWidth: 1,
                borderColor: selected ? colors.accent : colors.hairline,
                backgroundColor: selected ? colors.accentSoft : 'transparent',
                borderRadius: radii.pill,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm - 2,
              }}
            >
              <Feather name={s.icon} size={12} color={selected ? colors.accentText : colors.textTertiary} />
              <Text
                style={{
                  fontFamily: selected ? fonts.body.semibold : fonts.body.regular,
                  fontSize: fontSizes.callout,
                  color: selected ? colors.accentText : colors.textSecondary,
                }}
              >
                {s.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {section === 'accounts' ? <AccountsSection /> : null}
      {section === 'categories' ? <CategoriesSection /> : null}
      {section === 'budgets' ? <BudgetsSection /> : null}
      {section === 'recurring' ? <RecurringSection /> : null}
    </Screen>
  );
}
