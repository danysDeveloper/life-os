import { create } from 'zustand';
import { saveFocusSession } from '../db/repos';
import { useSettings, DEFAULTS } from './settings';
import { fireImmediate } from '../lib/notifications';
import * as Haptics from 'expo-haptics';
import type { FocusKind } from '../db/types';

async function notifyFocusOutcome(
  kind: FocusKind,
  status: 'completed' | 'abandoned',
  minutes: number
): Promise<void> {
  if (kind !== 'focus' || !useSettings.getState().notifFocusEnabled) return;
  const title = status === 'completed' ? 'Enfoque completado' : 'Enfoque abandonado';
  const body =
    status === 'completed'
      ? `Sesión de ${minutes} min terminada. Buen trabajo.`
      : `La sesión de ${minutes} min quedó a medias.`;
  await fireImmediate(title, body, { kind: 'focus', status });
}

type FocusState = {
  kind: FocusKind;
  running: boolean;
  endsAt: number | null;
  pausedRemaining: number | null;
  plannedSeconds: number;
  startedAtIso: string | null;
  cycleIndex: number;
  onSessionSaved: (() => void) | null;
  setOnSessionSaved: (cb: (() => void) | null) => void;
  start: () => void;
  pause: () => void;
  resume: () => void;
  abandon: () => Promise<void>;
  tick: () => Promise<void>;
  remainingSeconds: () => number;
};

function secondsFor(kind: FocusKind): number {
  const s = useSettings.getState();
  if (kind === 'focus') return (s.focusMinutes || DEFAULTS.focusMinutes) * 60;
  if (kind === 'short_break')
    return (s.shortBreakMinutes || DEFAULTS.shortBreakMinutes) * 60;
  return (s.longBreakMinutes || DEFAULTS.longBreakMinutes) * 60;
}

function nextKind(kind: FocusKind, cycleIndex: number): { kind: FocusKind; cycleIndex: number } {
  const cycles = useSettings.getState().cyclesPerRound || DEFAULTS.cyclesPerRound;
  if (kind !== 'focus') return { kind: 'focus', cycleIndex };
  const next = cycleIndex + 1;
  if (next >= cycles) return { kind: 'long_break', cycleIndex: 0 };
  return { kind: 'short_break', cycleIndex: next };
}

export const useFocus = create<FocusState>((set, get) => ({
  kind: 'focus',
  running: false,
  endsAt: null,
  pausedRemaining: null,
  plannedSeconds: secondsFor('focus'),
  startedAtIso: null,
  cycleIndex: 0,
  onSessionSaved: null,
  setOnSessionSaved: (cb) => set({ onSessionSaved: cb }),

  start: () => {
    const kind = get().kind;
    const planned = secondsFor(kind);
    set({
      running: true,
      plannedSeconds: planned,
      endsAt: Date.now() + planned * 1000,
      pausedRemaining: null,
      startedAtIso: new Date().toISOString(),
    });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  },

  pause: () => {
    const { endsAt } = get();
    if (!endsAt) return;
    set({
      running: false,
      pausedRemaining: Math.max(0, Math.round((endsAt - Date.now()) / 1000)),
      endsAt: null,
    });
  },

  resume: () => {
    const { pausedRemaining } = get();
    if (pausedRemaining == null) return;
    set({
      running: true,
      endsAt: Date.now() + pausedRemaining * 1000,
      pausedRemaining: null,
    });
  },

  abandon: async () => {
    const { startedAtIso, plannedSeconds, kind, remainingSeconds } = get();
    if (!startedAtIso) return;
    const completedSeconds = Math.max(0, plannedSeconds - remainingSeconds());
    set({
      running: false,
      endsAt: null,
      pausedRemaining: null,
      startedAtIso: null,
      plannedSeconds: secondsFor(get().kind),
    });
    await saveFocusSession({
      kind,
      status: 'abandoned',
      startedAt: startedAtIso,
      endedAt: new Date().toISOString(),
      plannedSeconds,
      completedSeconds,
    });
    notifyFocusOutcome(kind, 'abandoned', Math.round(plannedSeconds / 60));
    get().onSessionSaved?.();
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  },

  tick: async () => {
    const { running, endsAt } = get();
    if (!running || !endsAt) return;
    if (Date.now() < endsAt) return;
    const { startedAtIso, plannedSeconds, kind, cycleIndex } = get();
    const next = nextKind(kind, cycleIndex);
    set({
      kind: next.kind,
      cycleIndex: next.cycleIndex,
      running: false,
      endsAt: null,
      pausedRemaining: null,
      startedAtIso: null,
      plannedSeconds: secondsFor(next.kind),
    });
    if (startedAtIso) {
      await saveFocusSession({
        kind,
        status: 'completed',
        startedAt: startedAtIso,
        endedAt: new Date().toISOString(),
        plannedSeconds,
        completedSeconds: plannedSeconds,
      });
      notifyFocusOutcome(kind, 'completed', Math.round(plannedSeconds / 60));
      get().onSessionSaved?.();
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  },

  remainingSeconds: () => {
    const { running, endsAt, pausedRemaining, plannedSeconds } = get();
    if (running && endsAt) return Math.max(0, Math.round((endsAt - Date.now()) / 1000));
    if (pausedRemaining != null) return pausedRemaining;
    return plannedSeconds;
  },
}));
