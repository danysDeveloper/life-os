import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Haptics from 'expo-haptics';
import { createHabit, deleteHabit, updateHabit } from '../../db/repos';
import type { Habit } from '../../db/types';
import { ConfirmDialog, Field, PrimaryButton, QuietButton, Segmented, Sheet } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { bestDailyStreak, dateKey, weeklyGrid } from './streaks';
import { requestReminderPermission } from './notifications';

type Props = {
  habit: Habit | null;
  visible: boolean;
  logs?: ReadonlySet<string>;
  onClose: () => void;
  onSaved: () => void;
  onDelete: () => void;
};

const TARGET_OPTIONS: { value: number; label: string }[] = [
  { value: 7, label: 'Diario' },
  { value: 5, label: '5×sem' },
  { value: 3, label: '3×sem' },
  { value: 2, label: '2×sem' },
];

export function HabitSheet({ habit, visible, logs, onClose, onSaved, onDelete }: Props) {
  const { colors, fonts, fontSizes, radii, spacing, habitPalette } = useTheme();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(habitPalette[0]);
  const [target, setTarget] = useState(7);
  const [reminderOn, setReminderOn] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [permNotice, setPermNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const formKey = visible ? (habit?.id ?? 'new') : null;
  const [prevFormKey, setPrevFormKey] = useState<string | null>(null);
  if (formKey !== prevFormKey) {
    setPrevFormKey(formKey);
    if (formKey !== null) {
      setName(habit?.name ?? '');
      setColor(habit?.color ?? habitPalette[0]);
      setTarget(habit?.targetPerWeek ?? 7);
      setReminderOn(!!habit?.reminderTime);
      setReminderTime(habit?.reminderTime ?? '20:00');
      setShowTimePicker(false);
      setPermNotice(null);
      setSaveError(null);
    }
  }

  const [reminderHour, reminderMinute] = reminderTime.split(':').map(Number);
  const pickerValue = new Date();
  pickerValue.setHours(reminderHour || 0, reminderMinute || 0, 0, 0);

  const onTimePicked = (event: { type: string }, date?: Date) => {
    if (Platform.OS === 'android') setShowTimePicker(false);
    if (event.type === 'dismissed' || !date) return;
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    setReminderTime(`${h}:${m}`);
  };

  const save = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaveError(null);
    const rt = reminderOn ? reminderTime : null;
    if (rt) {
      const granted = await requestReminderPermission();
      if (!granted) {
        setPermNotice(
          'Permiso de notificaciones denegado: el recordatorio no sonará hasta que lo permitas en los ajustes del sistema.'
        );
      }
    }
    const input = { name: trimmed, color, targetPerWeek: target, reminderTime: rt };
    try {
      if (habit) await updateHabit(habit.id, input);
      else await createHabit(input);
      onSaved();
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'No se pudo guardar el hábito.');
    }
  };

  const confirmDelete = () => {
    if (!habit) return;
    setConfirmDeleteOpen(true);
  };

  const grid = habit && logs ? weeklyGrid(logs, new Date(), 12) : [];
  const best = habit && logs ? bestDailyStreak(logs, new Date()) : 0;

  return (
    <>
    <Sheet visible={visible} title={habit ? 'Editar hábito' : 'Nuevo hábito'} onClose={onClose}>
      <ScrollView contentContainerStyle={{ gap: spacing.lg }} showsVerticalScrollIndicator={false}>
        <Field label="Nombre" value={name} onChangeText={setName} placeholder="Leer 20 minutos…" maxLength={60} />

        <View style={{ gap: spacing.sm }}>
          <Text
            style={{
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.caption,
              color: colors.textSecondary,
              letterSpacing: 1.4,
              textTransform: 'uppercase',
            }}
          >
            Color
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
            {habitPalette.map((c) => {
              const selected = c === color;
              return (
                <Pressable
                  key={c}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  hitSlop={6}
                  onPress={() => {
                    Haptics.selectionAsync();
                    setColor(c);
                  }}
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    backgroundColor: c,
                    borderWidth: selected ? 2 : 0,
                    borderColor: colors.text,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: selected ? 1 : 0.75,
                  }}
                >
                  {selected ? <Feather name="check" size={14} color={colors.bg} /> : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={{ gap: spacing.sm }}>
          <Text
            style={{
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.caption,
              color: colors.textSecondary,
              letterSpacing: 1.4,
              textTransform: 'uppercase',
            }}
          >
            Frecuencia
          </Text>
          <Segmented options={TARGET_OPTIONS} value={target} onChange={(v) => setTarget(v)} />
        </View>

        <View style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text
              style={{
                fontFamily: fonts.body.medium,
                fontSize: fontSizes.caption,
                color: colors.textSecondary,
                letterSpacing: 1.4,
                textTransform: 'uppercase',
              }}
            >
              Recordatorio diario
            </Text>
            <Switch
              value={reminderOn}
              onValueChange={(v) => {
                Haptics.selectionAsync();
                setReminderOn(v);
              }}
              trackColor={{ false: colors.hairline, true: colors.accentSoft }}
              thumbColor={reminderOn ? colors.accent : colors.textTertiary}
            />
          </View>
          {reminderOn ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                Haptics.selectionAsync();
                setShowTimePicker(true);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.sm,
                alignSelf: 'flex-start',
                borderWidth: 1,
                borderColor: colors.hairline,
                borderRadius: radii.pill,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
              }}
            >
              <Feather name="clock" size={13} color={colors.accentText} />
              <Text
                style={{
                  fontFamily: fonts.body.semibold,
                  fontSize: fontSizes.callout,
                  color: colors.text,
                }}
              >
                {reminderTime}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {permNotice ? (
          <Text
            style={{
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.caption,
              color: colors.warning,
            }}
          >
            {permNotice}
          </Text>
        ) : null}
        {saveError ? (
          <Text
            style={{
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.caption,
              color: colors.danger,
            }}
          >
            {saveError}
          </Text>
        ) : null}

        {showTimePicker && Platform.OS === 'android' ? (
          <DateTimePicker value={pickerValue} mode="time" display="default" onChange={onTimePicked} />
        ) : null}
        {showTimePicker && Platform.OS === 'ios' ? (
          <View style={{ gap: spacing.sm }}>
            <DateTimePicker value={pickerValue} mode="time" display="spinner" onChange={onTimePicked} />
            <QuietButton label="Listo" onPress={() => setShowTimePicker(false)} />
          </View>
        ) : null}

        {habit && grid.length > 0 ? (
          <View
            style={{
              gap: spacing.sm,
              backgroundColor: colors.surface,
              borderColor: colors.hairline,
              borderWidth: 1,
              borderRadius: radii.md,
              padding: spacing.lg,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text
                style={{
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.caption,
                  color: colors.textSecondary,
                  letterSpacing: 1.4,
                  textTransform: 'uppercase',
                }}
              >
                Últimas 12 semanas
              </Text>
              <Text
                style={{
                  fontFamily: fonts.display.italic,
                  fontSize: fontSizes.callout,
                  color: colors.textTertiary,
                }}
              >
                mejor racha: {best} {best === 1 ? 'día' : 'días'}
              </Text>
            </View>
            <View style={{ gap: 4 }}>
              {grid.map((week, wi) => (
                <View key={wi} style={{ flexDirection: 'row', gap: 4 }}>
                  {week.days.map((day, di) => {
                    const future = day.future;
                    return (
                      <View
                        key={di}
                        style={{
                          width: 16,
                          height: 16,
                          borderRadius: 3,
                          backgroundColor: day.logged ? habit!.color : future ? 'transparent' : colors.bg,
                          borderWidth: 1,
                          borderColor: day.logged ? habit!.color : colors.hairline,
                          opacity: future ? 0.35 : 1,
                        }}
                      />
                    );
                  })}
                </View>
              ))}
            </View>
            <Text
              style={{
                fontFamily: fonts.body.regular,
                fontSize: fontSizes.caption,
                color: colors.textTertiary,
              }}
            >
              Hoy: {dateKey(new Date())} · la semana empieza el lunes
            </Text>
          </View>
        ) : null}

        <PrimaryButton label={habit ? 'Guardar cambios' : 'Crear hábito'} onPress={save} disabled={!name.trim()} />
        {habit ? <QuietButton label="Eliminar hábito" color={colors.danger} onPress={confirmDelete} /> : null}
      </ScrollView>
    </Sheet>
    <ConfirmDialog
      visible={confirmDeleteOpen && habit !== null}
      title="Eliminar hábito"
      message={`¿Eliminar «${habit?.name ?? ''}» y todo su historial? Esta acción no se puede deshacer.`}
      onCancel={() => setConfirmDeleteOpen(false)}
      onConfirm={async () => {
        setConfirmDeleteOpen(false);
        if (!habit) return;
        await deleteHabit(habit.id);
        onDelete();
      }}
    />
    </>
  );
}
