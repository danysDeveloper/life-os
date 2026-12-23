import React, { useCallback, useState } from 'react';
import { Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { getDb } from '../../db/client';
import { Screen, ScreenHeader, Segmented, Surface } from '../../components/ui';
import { useTheme, ThemeMode } from '../../theme/ThemeContext';
import { useSettings, DEFAULTS } from '../../store/settings';
import {
  hasNotificationPermission,
  requestNotificationPermission,
} from '../../lib/notifications';
import { syncTaskNotifications } from '../tasks/taskNotifications';

const CURRENCY_CODES = ['CUP', 'USD', 'EUR'];

type NotifKey = 'morning' | 'evening' | 'overdue' | 'weekly';

const NOTIF_ROWS: { key: NotifKey; label: string; desc: string }[] = [
  { key: 'morning', label: 'Recordatorio de mañana', desc: 'Las tareas del día y las que vencen mañana' },
  { key: 'evening', label: 'Cierre del día', desc: 'Lo que queda pendiente al final del día' },
  { key: 'overdue', label: 'Tareas atrasadas', desc: 'Solo los días que haya vencidas sin hacer' },
  { key: 'weekly', label: 'Resumen semanal', desc: 'Los domingos por la noche' },
];

const ENABLE_FIELD = {
  morning: 'notifMorningEnabled',
  evening: 'notifEveningEnabled',
  overdue: 'notifOverdueEnabled',
  weekly: 'notifWeeklyEnabled',
} as const;
const TIME_FIELD = {
  morning: 'notifMorningTime',
  evening: 'notifEveningTime',
  overdue: 'notifOverdueTime',
  weekly: 'notifWeeklyTime',
} as const;

function Stepper({
  label,
  value,
  suffix,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  suffix: string;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  const bump = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) {
      Haptics.selectionAsync();
      onChange(next);
    }
  };
  const btn = (name: 'minus' | 'plus', delta: number, disabled: boolean) => (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      disabled={disabled}
      onPress={() => bump(delta)}
      style={{
        width: 32,
        height: 32,
        borderRadius: radii.sm,
        borderWidth: 1,
        borderColor: colors.hairline,
        backgroundColor: colors.bg,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.35 : 1,
      }}
    >
      <Feather name={name} size={15} color={colors.textSecondary} />
    </Pressable>
  );
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.sm + 2,
      }}
    >
      <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>
        {label}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        {btn('minus', -step, value <= min)}
        <Text
          style={{
            fontFamily: fonts.display.medium,
            fontSize: fontSizes.subheading,
            color: colors.text,
            minWidth: 64,
            textAlign: 'center',
            fontVariant: ['tabular-nums'],
          }}
        >
          {value} {suffix}
        </Text>
        {btn('plus', step, value >= max)}
      </View>
    </View>
  );
}

export function SettingsScreen() {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  const settings = useSettings();
  const [counts, setCounts] = useState({ tasks: 0, habits: 0, sessions: 0 });
  const [permGranted, setPermGranted] = useState<boolean | null>(null);
  const [timePickerFor, setTimePickerFor] = useState<NotifKey | null>(null);

  useFocusEffect(
    useCallback(() => {
      hasNotificationPermission().then(setPermGranted);
      (async () => {
        const db = await getDb();
        const t = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM tasks');
        const h = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM habits');
        const s = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM focus_sessions');
        setCounts({ tasks: t?.n ?? 0, habits: h?.n ?? 0, sessions: s?.n ?? 0 });
      })();
    }, [])
  );

  const applyNotif = (patch: Parameters<typeof settings.setNotif>[0]) => {
    settings.setNotif(patch);
    requestNotificationPermission().then(() => syncTaskNotifications());
  };

  const notifValue = (key: NotifKey) => ({
    enabled: settings[ENABLE_FIELD[key]],
    time: settings[TIME_FIELD[key]],
  });

  const onDigestTimePicked = (event: { type: string }, date?: Date) => {
    const key = timePickerFor;
    if (Platform.OS === 'android') setTimePickerFor(null);
    if (!key || event.type === 'dismissed' || !date) return;
    const hhmm = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    applyNotif({ [TIME_FIELD[key]]: hhmm });
  };

  const sectionTitle = (text: string) => (
    <Text
      style={{
        fontFamily: fonts.body.medium,
        fontSize: fontSizes.caption,
        color: colors.textSecondary,
        letterSpacing: 1.6,
        textTransform: 'uppercase',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
        paddingBottom: spacing.sm,
      }}
    >
      {text}
    </Text>
  );

  return (
    <Screen>
      <ScreenHeader title="Ajustes" />
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xxxl }}>
        {sectionTitle('Apariencia')}
        <View style={{ paddingHorizontal: spacing.xl }}>
          <Segmented
            options={[
              { value: 'system' as ThemeMode, label: 'Sistema' },
              { value: 'light' as ThemeMode, label: 'Claro' },
              { value: 'dark' as ThemeMode, label: 'Oscuro' },
            ]}
            value={settings.themeMode}
            onChange={(v) => settings.setThemeMode(v)}
          />
        </View>

        {sectionTitle('Enfoque')}
        <Surface style={{ marginHorizontal: spacing.xl }}>
          <Stepper
            label="Duración del enfoque"
            value={settings.focusMinutes}
            suffix="min"
            min={5}
            max={90}
            step={5}
            onChange={(v) => settings.setDurations({ focusMinutes: v })}
          />
          <Stepper
            label="Descanso corto"
            value={settings.shortBreakMinutes}
            suffix="min"
            min={1}
            max={15}
            step={1}
            onChange={(v) => settings.setDurations({ shortBreakMinutes: v })}
          />
          <Stepper
            label="Descanso largo"
            value={settings.longBreakMinutes}
            suffix="min"
            min={5}
            max={45}
            step={5}
            onChange={(v) => settings.setDurations({ longBreakMinutes: v })}
          />
          <Stepper
            label="Ciclos antes del descanso largo"
            value={settings.cyclesPerRound}
            suffix=""
            min={2}
            max={8}
            step={1}
            onChange={(v) => settings.setDurations({ cyclesPerRound: v })}
          />
        </Surface>
        <Text
          style={{
            fontFamily: fonts.body.regular,
            fontSize: fontSizes.caption,
            color: colors.textTertiary,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.sm,
          }}
        >
          Por defecto: {DEFAULTS.focusMinutes}/{DEFAULTS.shortBreakMinutes}/{DEFAULTS.longBreakMinutes} min · {DEFAULTS.cyclesPerRound} ciclos.
        </Text>

        {sectionTitle('Notificaciones')}
        {permGranted === false && (
          <Surface style={{ marginHorizontal: spacing.xl, marginBottom: spacing.sm, gap: spacing.sm }}>
            <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>
              Las notificaciones están desactivadas en tu teléfono.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                requestNotificationPermission().then((ok) => {
                  setPermGranted(ok);
                  syncTaskNotifications();
                })
              }
              style={{
                alignSelf: 'flex-start',
                paddingHorizontal: spacing.lg,
                paddingVertical: spacing.sm,
                borderRadius: radii.sm,
                backgroundColor: colors.accent,
              }}
            >
              <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.textInverse }}>
                Activar notificaciones
              </Text>
            </Pressable>
          </Surface>
        )}
        <Surface style={{ marginHorizontal: spacing.xl }}>
          {NOTIF_ROWS.map((row) => {
            const v = notifValue(row.key);
            const [hh, mm] = v.time.split(':');
            const pickerDate = new Date();
            pickerDate.setHours(Number(hh) || 0, Number(mm) || 0, 0, 0);
            return (
              <View
                key={row.key}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: spacing.sm,
                  gap: spacing.md,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.body, color: colors.text }}>
                    {row.label}
                  </Text>
                  <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
                    {row.desc}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={!v.enabled}
                  onPress={() => setTimePickerFor(row.key)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 4,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 4,
                    borderRadius: radii.sm,
                    borderWidth: 1,
                    borderColor: colors.hairline,
                    opacity: v.enabled ? 1 : 0.4,
                  }}
                >
                  <Feather name="clock" size={13} color={colors.textSecondary} />
                  <Text
                    style={{
                      fontFamily: fonts.display.medium,
                      fontSize: fontSizes.caption,
                      color: colors.text,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {v.time}
                  </Text>
                </Pressable>
                <Switch
                  value={v.enabled}
                  onValueChange={(on) => {
                    Haptics.selectionAsync();
                    applyNotif({ [ENABLE_FIELD[row.key]]: on });
                  }}
                  trackColor={{ false: colors.hairline, true: colors.accent }}
                  thumbColor={colors.bg}
                />
              </View>
            );
          })}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: spacing.sm,
              gap: spacing.md,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.body, color: colors.text }}>
                Avisos de enfoque
              </Text>
              <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.caption, color: colors.textTertiary }}>
                Al completar o abandonar una sesión de enfoque
              </Text>
            </View>
            <Switch
              value={settings.notifFocusEnabled}
              onValueChange={(on) => {
                Haptics.selectionAsync();
                applyNotif({ notifFocusEnabled: on });
              }}
              trackColor={{ false: colors.hairline, true: colors.accent }}
              thumbColor={colors.bg}
            />
          </View>
        </Surface>
        <Text
          style={{
            fontFamily: fonts.body.regular,
            fontSize: fontSizes.caption,
            color: colors.textTertiary,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.sm,
          }}
        >
          Los recordatorios se regeneran cada vez que abres la app y solo se programan los días con contenido.
        </Text>
        {timePickerFor !== null && Platform.OS === 'android' && (
          <DateTimePicker
            value={(() => {
              const v = notifValue(timePickerFor);
              const [hh, mm] = v.time.split(':');
              const d = new Date();
              d.setHours(Number(hh) || 0, Number(mm) || 0, 0, 0);
              return d;
            })()}
            mode="time"
            display="default"
            onChange={onDigestTimePicked}
          />
        )}
        {timePickerFor !== null && Platform.OS === 'ios' && (
          <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.sm }}>
            <DateTimePicker
              value={(() => {
                const v = notifValue(timePickerFor);
                const [hh, mm] = v.time.split(':');
                const d = new Date();
                d.setHours(Number(hh) || 0, Number(mm) || 0, 0, 0);
                return d;
              })()}
              mode="time"
              display="spinner"
              onChange={onDigestTimePicked}
            />
            <Pressable onPress={() => setTimePickerFor(null)} style={{ alignSelf: 'flex-end', padding: spacing.sm }}>
              <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.accent }}>Listo</Text>
            </Pressable>
          </View>
        )}

        {sectionTitle('Dinero')}
        <View style={{ paddingHorizontal: spacing.xl }}>
          <Segmented
            options={CURRENCY_CODES.map((c) => ({ value: c, label: c }))}
            value={CURRENCY_CODES.includes(settings.currency) ? settings.currency : 'CUP'}
            onChange={(v) => settings.setCurrency(v)}
          />
        </View>
        <Text
          style={{
            fontFamily: fonts.body.regular,
            fontSize: fontSizes.caption,
            color: colors.textTertiary,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.sm,
          }}
        >
          Moneda por defecto para nuevos movimientos, cuentas y gráficos. Cada importe guardado conserva su propia moneda (CUP, USD o EUR).
        </Text>

        {sectionTitle('Tus datos')}
        <Surface style={{ marginHorizontal: spacing.xl, gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>Tareas</Text>
            <Text style={{ fontFamily: fonts.display.medium, fontSize: fontSizes.body, color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>{counts.tasks}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>Hábitos</Text>
            <Text style={{ fontFamily: fonts.display.medium, fontSize: fontSizes.body, color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>{counts.habits}</Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.body.regular, fontSize: fontSizes.body, color: colors.text }}>Sesiones de enfoque</Text>
            <Text style={{ fontFamily: fonts.display.medium, fontSize: fontSizes.body, color: colors.textSecondary, fontVariant: ['tabular-nums'] }}>{counts.sessions}</Text>
          </View>
        </Surface>
        <Text
          style={{
            fontFamily: fonts.body.regular,
            fontSize: fontSizes.caption,
            color: colors.textTertiary,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.sm,
          }}
        >
          Todo se guarda localmente en tu dispositivo (SQLite). Nada sale de tu teléfono.
        </Text>

        {sectionTitle('Acerca de')}
        <Text
          style={{
            fontFamily: fonts.display.italic,
            fontSize: fontSizes.callout,
            color: colors.textTertiary,
            paddingHorizontal: spacing.xl,
          }}
        >
          Life OS · versión 1.1.0 · Fases 1 y 2 — tareas, hábitos, enfoque y dinero.
        </Text>
      </ScrollView>
    </Screen>
  );
}
