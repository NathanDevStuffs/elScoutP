/*
 * "Send to laptop" over Wi-Fi. The laptop runs receive.py (repo root), which
 * listens on port 8765. The phone finds it on the local network, then posts
 * the CSV exports to it with the PIN the receiver prints.
 */
import * as Network from 'expo-network';
import { Platform } from 'react-native';

export const RECEIVER_PORT = 8765;
const APP_ID = 'elscoutp-receiver';

export type Laptop = { url: string; pin: string; name?: string };
export type Found = { url: string; name: string };
export type SendResult = { ok: true; saved: string[]; folder: string } | { ok: false; error: SendError };
export type SendError = 'pin' | 'locked' | 'unreachable' | 'refused';

/** "192.168.1.23", "192.168.1.23:9000" or "http://…" → "http://192.168.1.23:8765". Null if it isn't an address. */
export function normalizeAddress(input: string): string | null {
  const raw = input.trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
  const m = /^([A-Za-z0-9.-]+)(?::(\d{1,5}))?$/.exec(raw);
  if (!m) return null;
  const port = m[2] ? Number(m[2]) : RECEIVER_PORT;
  if (port < 1 || port > 65535) return null;
  return `http://${m[1].toLowerCase()}:${port}`;
}

/** The address without "http://" and the default port, for showing on screen. */
export const shortAddress = (url: string) => url.replace(/^http:\/\//, '').replace(`:${RECEIVER_PORT}`, '');

async function request(url: string, init: RequestInit, timeoutMs: number): Promise<Response | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: ctl.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Is an El ScoutP receiver answering at `url`? */
export async function probe(url: string, timeoutMs = 2500): Promise<Found | null> {
  const res = await request(`${url}/elscoutp`, { method: 'GET' }, timeoutMs);
  if (!res?.ok) return null;
  try {
    const body = await res.json();
    return body?.app === APP_ID ? { url, name: String(body.name || shortAddress(url)) } : null;
  } catch {
    return null;
  }
}

/** Check the PIN without sending anything. */
export async function checkPin(laptop: Laptop): Promise<{ ok: true; name: string } | { ok: false; error: SendError }> {
  const res = await request(`${laptop.url}/elscoutp/check`, { method: 'GET', headers: { 'X-ElScoutP-Pin': laptop.pin } }, 4000);
  if (!res) return { ok: false, error: 'unreachable' };
  if (res.status === 403) return { ok: false, error: 'pin' };
  if (res.status === 429) return { ok: false, error: 'locked' };
  if (!res.ok) return { ok: false, error: 'refused' };
  try {
    const body = await res.json();
    return { ok: true, name: String(body.name || shortAddress(laptop.url)) };
  } catch {
    return { ok: false, error: 'refused' };
  }
}

/**
 * Look for receivers on this phone's Wi-Fi network (the /24 around its own
 * address). Takes a few seconds; `onProgress` gets 0–1.
 */
export async function findLaptops(onProgress?: (done: number) => void): Promise<Found[] | 'no-network'> {
  if (Platform.OS === 'web') {
    const local = await probe(`http://localhost:${RECEIVER_PORT}`);
    return local ? [local] : [];
  }
  let ip = '';
  try {
    ip = await Network.getIpAddressAsync();
  } catch {
    ip = '';
  }
  const m = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  if (!m || ip === '0.0.0.0' || ip.startsWith('127.')) return 'no-network';

  const prefix = `${m[1]}.${m[2]}.${m[3]}.`;
  const hosts = Array.from({ length: 254 }, (_, i) => i + 1).filter((h) => h !== Number(m[4]));
  const found: Found[] = [];
  let done = 0;
  const BATCH = 64;
  for (let i = 0; i < hosts.length; i += BATCH) {
    const batch = hosts.slice(i, i + BATCH);
    const results = await Promise.all(batch.map((h) => probe(`http://${prefix}${h}:${RECEIVER_PORT}`, 1500)));
    for (const r of results) if (r) found.push(r);
    done += batch.length;
    onProgress?.(done / hosts.length);
  }
  return found;
}

export async function sendFiles(laptop: Laptop, files: { name: string; text: string }[], device: string): Promise<SendResult> {
  const res = await request(
    `${laptop.url}/elscoutp/files`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-ElScoutP-Pin': laptop.pin },
      body: JSON.stringify({ device, files }),
    },
    20000,
  );
  if (!res) return { ok: false, error: 'unreachable' };
  if (res.status === 403) return { ok: false, error: 'pin' };
  if (res.status === 429) return { ok: false, error: 'locked' };
  if (!res.ok) return { ok: false, error: 'refused' };
  try {
    const body = await res.json();
    return { ok: true, saved: body.saved ?? [], folder: String(body.folder ?? '') };
  } catch {
    return { ok: false, error: 'refused' };
  }
}

export const ERROR_TEXT: Record<SendError, string> = {
  pin: 'Wrong PIN. Check the number shown on the laptop.',
  locked: 'Too many wrong PINs. Wait a minute, then try again.',
  unreachable: 'Can’t reach the laptop. Is receive.py running, and are both on the same Wi-Fi?',
  refused: 'The laptop refused the files.',
};
