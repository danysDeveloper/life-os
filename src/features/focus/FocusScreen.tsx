import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import * as Haptics from 'expo-haptics';
import { getDb } from '../../db/client';
import { Screen, ScreenHeader } from '../../components/ui';
import { useTheme } from '../../theme/ThemeContext';
import { useFocus } from '../../store/focus';
import { useSettings, DEFAULTS } from '../../store/settings';
import type { FocusKind } from '../../db/types';

const KIND_LABEL: Record<FocusKind, string> = {
  focus: 'Enfoque',
  short_break: 'Descanso corto',
  long_break: 'Descanso largo',
};

function mmss(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FocusScreen() {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  const settings = useSettings();
  const focus = useFocus();
  const [, setNow] = useState(0);
  const [todaySeconds, setTodaySeconds] = useState(0);
  const [todaySessions, setTodaySessions] = useState(0);

  const loadTotals = useCallback(async () => {
    const db = await getDb();
    const localStart = new Date();
    localStart.setHours(0, 0, 0, 0);
    const to = new Date(localStart.getTime() + 24 * 3600 * 1000).toISOString();
    const row = await db.getFirstAsync<{ secs: number; n: number }>(
      `SELECT COALESCE(SUM(completed_seconds), 0) AS secs, COUNT(*) AS n
       FROM focus_sessions
       WHERE kind = 'focus' AND status = 'completed' AND started_at >= ? AND started_at < ?`,
      [localStart.toISOString(), to]
    );
    return { secs: row?.secs ?? 0, n: row?.n ?? 0 };
  }, []);

  useEffect(() => {
    const apply = (r: { secs: number; n: number }) => {
      setTodaySeconds(r.secs);
      setTodaySessions(r.n);
    };
    loadTotals().then(apply);
    useFocus.getState().setOnSessionSaved(() => {
      loadTotals().then(apply);
    });
    return () => useFocus.getState().setOnSessionSaved(null);
  }, [loadTotals]);

  useEffect(() => {
    let busy = false;
    const id = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        await useFocus.getState().tick();
        setNow(Date.now());
      } finally {
        busy = false;
      }
    }, 400);
    return () => clearInterval(id);
  }, []);

  const remaining = focus.remainingSeconds();
  const planned = focus.plannedSeconds || 1;
  const progress = Math.min(1, Math.max(0, 1 - remaining / planned));
  const isFocusPhase = focus.kind === 'focus';
  const cycles = settings.cyclesPerRound || DEFAULTS.cyclesPerRound;

  const primaryAction = () => {
    if (focus.running) {
      Haptics.selectionAsync();
      focus.pause();
    } else if (focus.pausedRemaining != null) {
      focus.resume();
    } else {
      focus.start();
    }
  };

  return (
    <Screen>
      <ScreenHeader title="Enfoque" subtitle={format(new Date(), "EEEE, d 'de' MMMM", { locale: es })} />
      <View style={{ flex: 1, paddingHorizontal: spacing.xl, gap: spacing.xl }}>
        <View style={{ alignItems: 'center', gap: spacing.md, marginTop: spacing.xl }}>
          <Text
            style={{
              fontFamily: fonts.body.semibold,
              fontSize: fontSizes.caption,
              color: isFocusPhase ? colors.accentText : colors.success,
              letterSpacing: 2.4,
              textTransform: 'uppercase',
            }}
          >
            {KIND_LABEL[focus.kind]}
          </Text>
          <Text
            style={{
              fontFamily: fonts.display.regular,
              fontSize: 88,
              lineHeight: 92,
              color: colors.text,
              fontVariant: ['tabular-nums'],
            }}
          >
            {mmss(remaining)}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: spacing.xs }}>
            {Array.from({ length: cycles }, (_, i) => (
              <View
                key={i}
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: i < focus.cycleIndex || (focus.cycleIndex === 0 && focus.kind !== 'focus') ? colors.accent : colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: i < focus.cycleIndex ? colors.accent : colors.hairline,
                }}
              />
            ))}
          </View>
        </View>

        <View
          style={{
            height: 3,
            backgroundColor: colors.surfaceAlt,
            borderRadius: 2,
            overflow: 'hidden',
          }}
        >
          <View
            style={{
              height: 3,
              width: `${progress * 100}%`,
              backgroundColor: isFocusPhase ? colors.accent : colors.success,
              borderRadius: 2,
            }}
          />
        </View>

        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <Pressable
            accessibilityRole="button"
            onPress={primaryAction}
            style={({ pressed }) => [
              {
                minWidth: 200,
                backgroundColor: isFocusPhase ? colors.accent : colors.success,
                borderRadius: radii.sm,
                paddingVertical: spacing.lg,
                paddingHorizontal: spacing.xxl,
                alignItems: 'center',
                flexDirection: 'row',
                justifyContent: 'center',
                gap: spacing.sm,
                opacity: pressed ? 0.82 : 1,
              },
            ]}
          >
            <Feather
              name={focus.running ? 'pause' : focus.pausedRemaining != null ? 'play' : 'play'}
              size={18}
              color={colors.textInverse}
            />
            <Text
              style={{
                fontFamily: fonts.body.semibold,
                fontSize: fontSizes.subheading,
                color: colors.textInverse,
                letterSpacing: 0.3,
              }}
            >
              {focus.running ? 'Pausar' : focus.pausedRemaining != null ? 'Reanudar' : 'Comenzar'}
            </Text>
          </Pressable>
          {focus.startedAtIso ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => focus.abandon()}
              style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1, flexDirection: 'row', alignItems: 'center', gap: 6 }]}
            >
              <Feather name="x-circle" size={14} color={colors.danger} />
              <Text style={{ fontFamily: fonts.body.medium, fontSize: fontSizes.callout, color: colors.danger }}>
                Abandonar sesión
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View
          style={{
            marginTop: 'auto',
            marginBottom: spacing.lg,
            backgroundColor: colors.surface,
            borderColor: colors.hairline,
            borderWidth: 1,
            borderRadius: radii.md,
            padding: spacing.lg,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View>
            <Text
              style={{
                fontFamily: fonts.body.medium,
                fontSize: fontSizes.caption,
                color: colors.textSecondary,
                letterSpacing: 1.4,
                textTransform: 'uppercase',
              }}
            >
              Hoy
            </Text>
            <Text
              style={{
                fontFamily: fonts.display.medium,
                fontSize: fontSizes.heading,
                color: colors.text,
                marginTop: 2,
              }}
            >
              {Math.round(todaySeconds / 60)} min enfocados
            </Text>
          </View>
          <Text
            style={{
              fontFamily: fonts.display.italic,
              fontSize: fontSizes.callout,
              color: colors.textTertiary,
            }}
          >
            {todaySessions} {todaySessions === 1 ? 'sesión' : 'sesiones'}
          </Text>
        </View>
      </View>
    </Screen>
  );
}
