import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';

export const isNativePlatform = Platform.OS === 'ios' || Platform.OS === 'android';

if (isNativePlatform) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

const readyChannels = new Set<string>();

export async function ensureChannel(id: string, name: string): Promise<void> {
  if (!isNativePlatform || readyChannels.has(id)) return;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(id, {
      name,
      importance: AndroidImportance.HIGH,
    });
  }
  readyChannels.add(id);
}

export async function hasNotificationPermission(): Promise<boolean> {
  if (!isNativePlatform) return false;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNativePlatform) return false;
  try {
    await ensureChannel('lifeos', 'Life OS');
    const { status: existing } = await Notifications.getPermissionsAsync();
    if (existing === 'granted') return true;
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function fireImmediate(
  title: string,
  body: string,
  data?: Record<string, unknown>
): Promise<void> {
  if (!isNativePlatform) return;
  try {
    if (!(await hasNotificationPermission())) return;
    await Notifications.scheduleNotificationAsync({
      content: { title, body, data },
      trigger: null,
    });
  } catch {
    // best-effort
  }
}
