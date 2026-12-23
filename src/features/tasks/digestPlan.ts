import { addDays, format } from 'date-fns';
import type { Task } from '../../db/types';
import { dateKey } from '../habits/streaks';

export type DigestKind = 'morning' | 'evening' | 'overdue' | 'weekly';

export interface DigestPref {
  enabled: boolean;
  time: string;
}

export interface DigestPrefs {
  morning: DigestPref;
  evening: DigestPref;
  overdue: DigestPref;
  weekly: DigestPref;
}

export interface DigestItem {
  kind: DigestKind;
  dayKey: string;
  time: string;
  title: string;
  body: string;
}

const HORIZON_DAYS = 7;
const MAX_TITLES = 5;

function titleList(tasks: Task[]): string {
  const names = tasks.slice(0, MAX_TITLES).map((t) => t.title);
  const extra = tasks.length - names.length;
  return names.join(', ') + (extra > 0 ? ` y ${extra} más` : '');
}

const dueOn = (tasks: Task[], dayKey: string) =>
  tasks.filter((t) => !t.done && t.dueDate === dayKey);

const overdueBefore = (tasks: Task[], dayKey: string) =>
  tasks.filter(
    (t) => !t.repeatDaily && !t.done && t.dueDate !== null && t.dueDate < dayKey
  );

const dailyTasks = (tasks: Task[]) => tasks.filter((t) => t.repeatDaily);

export function buildTaskDigests(
  tasks: Task[],
  prefs: DigestPrefs,
  today: Date,
  completionsThisWeek: number
): DigestItem[] {
  const items: DigestItem[] = [];

  for (let i = 0; i < HORIZON_DAYS; i++) {
    const day = addDays(today, i);
    const dayKey = dateKey(day);
    const tomorrowKey = dateKey(addDays(day, 1));

    if (prefs.morning.enabled) {
      const todayTasks = [...dueOn(tasks, dayKey), ...dailyTasks(tasks)];
      const tomorrowTasks = dueOn(tasks, tomorrowKey);
      if (todayTasks.length > 0 || tomorrowTasks.length > 0) {
        const parts: string[] = [];
        if (todayTasks.length > 0) parts.push(`Hoy: ${titleList(todayTasks)}`);
        if (tomorrowTasks.length > 0) parts.push(`Mañana vence: ${titleList(tomorrowTasks)}`);
        items.push({
          kind: 'morning',
          dayKey,
          time: prefs.morning.time,
          title: 'Buen día',
          body: parts.join('\n'),
        });
      }
    }

    if (prefs.evening.enabled) {
      const pending = [...dueOn(tasks, dayKey), ...overdueBefore(tasks, dayKey)];
      if (pending.length > 0) {
        items.push({
          kind: 'evening',
          dayKey,
          time: prefs.evening.time,
          title: 'Cierre del día',
          body: `Por hacer: ${titleList(pending)}`,
        });
      }
    }

    if (prefs.overdue.enabled) {
      const overdue = overdueBefore(tasks, dayKey);
      if (overdue.length > 0) {
        items.push({
          kind: 'overdue',
          dayKey,
          time: prefs.overdue.time,
          title: 'Tareas atrasadas',
          body: `${overdue.length === 1 ? 'Llevas 1 tarea atrasada' : `Llevas ${overdue.length} tareas atrasadas`}: ${titleList(overdue)}`,
        });
      }
    }

    if (prefs.weekly.enabled && format(day, 'i') === '7') {
      const pending = tasks.filter((t) => !t.done && !t.repeatDaily).length;
      if (completionsThisWeek === 0 && pending === 0) continue;
      const unit = completionsThisWeek === 1 ? 'tarea' : 'tareas';
      items.push({
        kind: 'weekly',
        dayKey,
        time: prefs.weekly.time,
        title: 'Resumen semanal',
        body: `Esta semana completaste ${completionsThisWeek} ${unit} · ${pending} pendientes ahora`,
      });
    }
  }

  return items;
}
