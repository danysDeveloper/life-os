import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { addDays, format } from 'date-fns';
import { es } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { listHabits, listHabitLogs, setHabitLog } from '../../db/repos';
import type { Habit, HabitLog } from '../../db/types';
import { AddRow, EmptyState, Screen, ScreenHeader } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { dateKey, currentDailyStreak, currentWeeklyStreak, weekStart } from './streaks';
import { HabitSheet } from './HabitSheet';
import { syncHabitReminders } from './notifications';

export function HabitsScreen() {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [sheetHabit, setSheetHabit] = useState<Habit | 'new' | null>(null);

  const today = useMemo(() => new Date(), []);
  const todayKey = dateKey(today);

  const reload = useCallback(async () => {
    const since = format(addDays(new Date(), -400), 'yyyy-MM-dd');
    const [h, l] = await Promise.all([listHabits(), listHabitLogs(since)]);
    setHabits(h);
    setLogs(l);
    syncHabitReminders(h);
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  const logsByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of logs) {
      const set = map.get(log.habitId) ?? new Set<string>();
      set.add(log.date);
      map.set(log.habitId, set);
    }
    return map;
  }, [logs]);

  const onToggleToday = async (habit: Habit) => {
    const set = logsByHabit.get(habit.id);
    const logged = set?.has(todayKey) ?? false;
    Haptics.notificationAsync(
      logged ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success
    );
    await setHabitLog(habit.id, todayKey, !logged);
    await reload();
  };

  const weekDays = useMemo(() => {
    const start = weekStart(today);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [today]);

  const renderHabit = ({ item }: { item: Habit }) => {
    const logged = logsByHabit.get(item.id) ?? new Set<string>();
    const isDaily = item.targetPerWeek >= 7;
    const streak = isDaily
      ? currentDailyStreak(logged, today)
      : currentWeeklyStreak(logged, today, item.targetPerWeek);
    const checkedToday = logged.has(todayKey);
    const weekCount = weekDays.filter((d) => logged.has(dateKey(d))).length;

    return (
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          paddingHorizontal: spacing.xl,
          paddingVertical: spacing.md + 2,
        }}
      >
        <View style={{ width: 3, height: 40, borderRadius: 2, backgroundColor: item.color }} />
        <Pressable style={{ flex: 1 }} onPress={() => setSheetHabit(item)} accessibilityRole="button">
          <Text
            numberOfLines={1}
            style={{
              fontFamily: fonts.display.medium,
              fontSize: fontSizes.subheading,
              color: colors.text,
            }}
          >
            {item.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Feather name="trending-up" size={12} color={streak > 0 ? item.color : colors.textTertiary} />
              <Text
                style={{
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.caption,
                  color: streak > 0 ? colors.textSecondary : colors.textTertiary,
                }}
              >
                {streak} {isDaily ? (streak === 1 ? 'día' : 'días') : streak === 1 ? 'semana' : 'semanas'}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 3 }}>
              {weekDays.map((d, i) => {
                const on = logged.has(dateKey(d));
                const future = dateKey(d) > todayKey;
                return (
                  <View
                    key={i}
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 2,
                      backgroundColor: on ? item.color : future ? 'transparent' : colors.surfaceAlt,
                      borderWidth: future ? 1 : 0,
                      borderColor: colors.hairline,
                      opacity: future ? 0.5 : 1,
                    }}
                  />
                );
              })}
            </View>
            {!isDaily ? (
              <Text
                style={{
                  fontFamily: fonts.body.regular,
                  fontSize: fontSizes.caption,
                  color: colors.textTertiary,
                }}
              >
                {weekCount}/{item.targetPerWeek}
              </Text>
            ) : null}
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: checkedToday }}
          hitSlop={8}
          onPress={() => onToggleToday(item)}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            borderWidth: 1.5,
            borderColor: checkedToday ? item.color : colors.border,
            backgroundColor: checkedToday ? item.color : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {checkedToday ? <Feather name="check" size={17} color={colors.textInverse} /> : null}
        </Pressable>
      </View>
    );
  };

  return (
    <Screen>
      <ScreenHeader
        title="Hábitos"
        subtitle={format(today, "EEEE, d 'de' MMMM", { locale: es })}
      />
      <FlatList
        data={habits}
        keyExtractor={(item) => item.id}
        style={{ flex: 1 }}
        renderItem={renderHabit}
        ItemSeparatorComponent={() => (
          <View
            style={{
              height: 1,
              backgroundColor: colors.hairline,
              marginHorizontal: spacing.xl,
            }}
          />
        )}
        ListEmptyComponent={
          <EmptyState line="Aún no hay hábitos. Empieza con uno pequeño; la constancia hará el resto." />
        }
        ListFooterComponent={<AddRow label="Nuevo hábito" onPress={() => setSheetHabit('new')} />}
        contentContainerStyle={{ paddingBottom: spacing.xxxl }}
      />
      <HabitSheet
        habit={sheetHabit === 'new' ? null : sheetHabit}
        visible={sheetHabit !== null}
        logs={sheetHabit && sheetHabit !== 'new' ? logsByHabit.get(sheetHabit.id) : undefined}
        onClose={() => setSheetHabit(null)}
        onSaved={async () => {
          setSheetHabit(null);
          await reload();
        }}
        onDelete={() => {
          setSheetHabit(null);
          reload();
        }}
      />
    </Screen>
  );
}
