import { create } from 'zustand';
import { getAllSettings, setSetting } from '../db/repos';
import type { ThemeMode } from '../theme/ThemeContext';

export const DEFAULTS = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesPerRound: 4,
  currency: 'CUP',
  notifMorningEnabled: true,
  notifMorningTime: '09:00',
  notifEveningEnabled: true,
  notifEveningTime: '21:00',
  notifOverdueEnabled: true,
  notifOverdueTime: '18:00',
  notifWeeklyEnabled: true,
  notifWeeklyTime: '20:00',
  notifFocusEnabled: true,
};

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

type SettingsState = {
  hydrated: boolean;
  themeMode: ThemeMode;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  cyclesPerRound: number;
  currency: string;
  notifMorningEnabled: boolean;
  notifMorningTime: string;
  notifEveningEnabled: boolean;
  notifEveningTime: string;
  notifOverdueEnabled: boolean;
  notifOverdueTime: string;
  notifWeeklyEnabled: boolean;
  notifWeeklyTime: string;
  notifFocusEnabled: boolean;
  load: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => void;
  setCurrency: (currency: string) => void;
  setDurations: (patch: Partial<Omit<SettingsState, 'hydrated' | 'themeMode' | 'currency' | 'notifMorningEnabled' | 'notifMorningTime' | 'notifEveningEnabled' | 'notifEveningTime' | 'notifOverdueEnabled' | 'notifOverdueTime' | 'notifWeeklyEnabled' | 'notifWeeklyTime' | 'notifFocusEnabled' | 'load' | 'setThemeMode' | 'setCurrency' | 'setDurations' | 'setNotif'>>) => void;
  setNotif: (patch: Partial<Pick<SettingsState, 'notifMorningEnabled' | 'notifMorningTime' | 'notifEveningEnabled' | 'notifEveningTime' | 'notifOverdueEnabled' | 'notifOverdueTime' | 'notifWeeklyEnabled' | 'notifWeeklyTime' | 'notifFocusEnabled'>>) => void;
};

export const useSettings = create<SettingsState>((set, get) => ({
  hydrated: false,
  themeMode: 'system',
  ...DEFAULTS,
  load: async () => {
    const all = await getAllSettings();
    const num = (key: string, fallback: number) => {
      const v = parseInt(all[key] ?? '', 10);
      return Number.isFinite(v) && v > 0 ? v : fallback;
    };
    const mode = all['themeMode'];
    set({
      hydrated: true,
      themeMode:
        mode === 'light' || mode === 'dark' || mode === 'system'
          ? mode
          : 'system',
      focusMinutes: num('focusMinutes', DEFAULTS.focusMinutes),
      shortBreakMinutes: num('shortBreakMinutes', DEFAULTS.shortBreakMinutes),
      longBreakMinutes: num('longBreakMinutes', DEFAULTS.longBreakMinutes),
      cyclesPerRound: num('cyclesPerRound', DEFAULTS.cyclesPerRound),
      currency: (all['currency'] ?? '').trim() || DEFAULTS.currency,
      notifMorningEnabled: all['notifMorningEnabled'] !== '0',
      notifMorningTime: TIME_RE.test(all['notifMorningTime'] ?? '') ? all['notifMorningTime'] : DEFAULTS.notifMorningTime,
      notifEveningEnabled: all['notifEveningEnabled'] !== '0',
      notifEveningTime: TIME_RE.test(all['notifEveningTime'] ?? '') ? all['notifEveningTime'] : DEFAULTS.notifEveningTime,
      notifOverdueEnabled: all['notifOverdueEnabled'] !== '0',
      notifOverdueTime: TIME_RE.test(all['notifOverdueTime'] ?? '') ? all['notifOverdueTime'] : DEFAULTS.notifOverdueTime,
      notifWeeklyEnabled: all['notifWeeklyEnabled'] !== '0',
      notifWeeklyTime: TIME_RE.test(all['notifWeeklyTime'] ?? '') ? all['notifWeeklyTime'] : DEFAULTS.notifWeeklyTime,
      notifFocusEnabled: all['notifFocusEnabled'] !== '0',
    });
  },
  setThemeMode: (mode) => {
    set({ themeMode: mode });
    setSetting('themeMode', mode);
  },
  setCurrency: (currency) => {
    set({ currency });
    setSetting('currency', currency);
  },
  setDurations: (patch) => {
    set(patch);
    for (const [key, value] of Object.entries(patch)) {
      setSetting(key, String(value));
    }
  },
  setNotif: (patch) => {
    set(patch);
    for (const [key, value] of Object.entries(patch)) {
      setSetting(key, typeof value === 'boolean' ? (value ? '1' : '0') : String(value));
    }
  },
}));
