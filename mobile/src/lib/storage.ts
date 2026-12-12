import AsyncStorage from '@react-native-async-storage/async-storage';

export const KEYS = {
  scoutName: 'elscoutp.scoutName',
  theme: 'elscoutp.theme',
  queue: 'elscoutp.queue.v1',
  dashboard: 'elscoutp.dashboard.v1',
  nextMatch: 'elscoutp.nextMatch',
  laptop: 'elscoutp.laptop',
  pinGuard: 'elscoutp.pinGuard',
} as const;

export async function readJSON<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export async function writeJSON(key: string, value: unknown): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
