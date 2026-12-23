import * as Notifications from 'expo-notifications';
import { listTasks, listTaskCompletions } from '../../db/repos';
import { ensureChannel, hasNotificationPermission, isNativePlatform } from '../../lib/notifications';
import { useSettings } from '../../store/settings';
import { dateKey, weekStart } from '../habits/streaks';
import { buildTaskDigests, type DigestKind } from './digestPlan';

const ID_PREFIX = 'task-';
const CHANNEL_ID = 'tasks';

function triggerAt(dayKey: string, hhmm: string): Date {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return new Date(
    `${dayKey}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00`
  );
}

export async function syncTaskNotifications(): Promise<void> {
  if (!isNativePlatform) return;
  try {
    await ensureChannel(CHANNEL_ID, 'Recordatorios de tareas');
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.identifier.startsWith(ID_PREFIX))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
    if (!(await hasNotificationPermission())) return;

    const s = useSettings.getState();
    const tasks = await listTasks();

    const weekKey = dateKey(weekStart(new Date()));
    const logs = await listTaskCompletions(weekKey);
    const completionsThisWeek =
      logs.filter((l) => l.date >= weekKey).length +
      tasks.filter((t) => t.done && t.doneAt !== null && t.doneAt.slice(0, 10) >= weekKey)
        .length;

    const items = buildTaskDigests(
      tasks,
      {
        morning: { enabled: s.notifMorningEnabled, time: s.notifMorningTime },
        evening: { enabled: s.notifEveningEnabled, time: s.notifEveningTime },
        overdue: { enabled: s.notifOverdueEnabled, time: s.notifOverdueTime },
        weekly: { enabled: s.notifWeeklyEnabled, time: s.notifWeeklyTime },
      },
      new Date(),
      completionsThisWeek
    );

    await Promise.all(
      items.map((it) =>
        Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX}${it.kind}-${it.dayKey}`,
          content: {
            title: it.title,
            body: it.body,
            data: { kind: it.kind satisfies DigestKind, day: it.dayKey },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: triggerAt(it.dayKey, it.time),
            channelId: CHANNEL_ID,
          },
        })
      )
    );
  } catch {
    // best-effort
  }
}
