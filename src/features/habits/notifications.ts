import * as Notifications from 'expo-notifications';
import type { Habit } from '../../db/types';
import { ensureChannel, isNativePlatform, requestNotificationPermission } from '../../lib/notifications';

const CHANNEL_ID = 'habits';
const ID_PREFIX = 'habit-reminder-';

export function habitNotificationId(habitId: string): string {
  return `${ID_PREFIX}${habitId}`;
}

export async function requestReminderPermission(): Promise<boolean> {
  await ensureChannel(CHANNEL_ID, 'Recordatorios de hábitos');
  return requestNotificationPermission();
}

export async function syncHabitReminders(habits: Habit[]): Promise<void> {
  if (!isNativePlatform) return;
  try {
    await ensureChannel(CHANNEL_ID, 'Recordatorios de hábitos');
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.identifier.startsWith(ID_PREFIX))
        .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier))
    );
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return;
    await Promise.all(
      habits
        .filter((h) => h.reminderTime)
        .map((h) => {
          const [hour = 0, minute = 0] = (h.reminderTime as string).split(':').map(Number);
          return Notifications.scheduleNotificationAsync({
            identifier: habitNotificationId(h.id),
            content: {
              title: 'Hora del hábito',
              body: `«${h.name}» — es la hora de tu compromiso del día.`,
              data: { habitId: h.id },
            },
            trigger: {
              type: Notifications.SchedulableTriggerInputTypes.DAILY,
              hour,
              minute,
              channelId: CHANNEL_ID,
            },
          });
        })
    );
  } catch {
    // Las notificaciones son best-effort: nunca deben romper la app.
  }
}
