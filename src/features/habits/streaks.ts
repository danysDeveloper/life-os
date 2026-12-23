import { addDays, differenceInCalendarDays, format, startOfWeek } from 'date-fns';

export function dateKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function weekStart(d: Date): Date {
  return startOfWeek(d, { weekStartsOn: 1 });
}

export function currentDailyStreak(logged: ReadonlySet<string>, today: Date): number {
  let streak = 0;
  let cursor = today;
  if (!logged.has(dateKey(cursor))) {
    cursor = addDays(cursor, -1);
  }
  while (logged.has(dateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function bestDailyStreak(logged: ReadonlySet<string>, today: Date, daysBack = 365): number {
  let best = 0;
  let run = 0;
  for (let i = daysBack; i >= 0; i--) {
    const day = addDays(today, -i);
    if (logged.has(dateKey(day))) {
      run += 1;
      best = Math.max(best, run);
    } else {
      run = 0;
    }
  }
  return best;
}

function weeksAgoCount(
  logged: ReadonlySet<string>,
  today: Date,
  weeksAgo: number,
  daysInWeek: number
): number {
  const start = addDays(weekStart(today), -7 * weeksAgo);
  let count = 0;
  for (let i = 0; i < daysInWeek; i++) {
    if (logged.has(dateKey(addDays(start, i)))) count += 1;
  }
  return count;
}

export function currentWeeklyStreak(
  logged: ReadonlySet<string>,
  today: Date,
  targetPerWeek: number
): number {
  const daysElapsedThisWeek = differenceInCalendarDays(today, weekStart(today)) + 1;
  let weeksAgo = 0;
  if (weeksAgoCount(logged, today, 0, daysElapsedThisWeek) < targetPerWeek) {
    if (daysElapsedThisWeek < 7) {
      weeksAgo = 1;
    } else {
      return 0;
    }
  }
  let streak = 0;
  while (weeksAgoCount(logged, today, weeksAgo, 7) >= targetPerWeek) {
    streak += 1;
    weeksAgo += 1;
  }
  return streak;
}

export function weeklyGrid(
  logged: ReadonlySet<string>,
  today: Date,
  weeks: number
): { weekStartDate: Date; days: { date: Date; logged: boolean; future: boolean }[] }[] {
  const grid: { weekStartDate: Date; days: { date: Date; logged: boolean; future: boolean }[] }[] = [];
  const todayK = dateKey(today);
  for (let w = weeks - 1; w >= 0; w--) {
    const start = addDays(weekStart(today), -7 * w);
    const days: { date: Date; logged: boolean; future: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(start, i);
      const k = dateKey(date);
      days.push({ date, logged: logged.has(k), future: k > todayK });
    }
    grid.push({ weekStartDate: start, days });
  }
  return grid;
}
