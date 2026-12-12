/*
 * Dashboard sign-in. Who is signed in lives only in memory, so the Dashboard
 * locks again when the app is closed, after it has been in the background for
 * a while, or when the lead taps "Lock".
 *
 * Wrong PINs are counted across all profiles and saved on the phone, so
 * switching profile or restarting the app doesn't skip the cooldown.
 */
import * as Crypto from 'expo-crypto';
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { ADMINS, pinMessage, type AdminProfile } from '@/config/admins';
import { KEYS, readJSON, writeJSON } from '@/lib/storage';

const MAX_TRIES = 5;
const COOLDOWN_MS = 30_000;
/** Lock if the app spends longer than this in the background. */
const AWAY_MS = 5 * 60_000;

type Guard = { fails: number; until: number };

export type UnlockResult =
  | { ok: true }
  | { ok: false; reason: 'wrong'; triesLeft: number }
  | { ok: false; reason: 'cooldown' }
  | { ok: false; reason: 'error' };

type AdminContext = {
  admin: AdminProfile | null;
  /** Seconds before PINs can be tried again after too many wrong ones (0 = now). */
  cooldownLeft: number;
  unlock: (id: string, pin: string) => Promise<UnlockResult>;
  lock: () => void;
};

const Ctx = createContext<AdminContext | null>(null);

const secondsUntil = (until: number) => Math.max(0, Math.ceil((until - Date.now()) / 1000));

export function AdminProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const guard = useRef<Guard>({ fails: 0, until: 0 });
  const awayAt = useRef<number | null>(null);

  const saveGuard = (next: Guard) => {
    guard.current = next;
    setCooldownUntil(next.until);
    setCooldownLeft(secondsUntil(next.until));
    writeJSON(KEYS.pinGuard, next);
  };

  // Restore the wrong-PIN count from last time.
  useEffect(() => {
    readJSON<Guard>(KEYS.pinGuard, { fails: 0, until: 0 }).then((saved) => {
      guard.current = { fails: Number(saved?.fails) || 0, until: Number(saved?.until) || 0 };
      setCooldownUntil(guard.current.until);
      setCooldownLeft(secondsUntil(guard.current.until));
    });
  }, []);

  // Count the cooldown down once a second.
  useEffect(() => {
    if (!cooldownUntil) return;
    const id = setInterval(() => {
      const left = secondsUntil(cooldownUntil);
      setCooldownLeft(left);
      if (!left) setCooldownUntil(0);
    }, 250);
    return () => clearInterval(id);
  }, [cooldownUntil]);

  // Lock after a long time in the background. Short trips (the share sheet,
  // a permission prompt, checking a message) keep the lead signed in.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        awayAt.current ??= Date.now();
      } else if (state === 'active') {
        if (awayAt.current !== null && Date.now() - awayAt.current > AWAY_MS) setAdmin(null);
        awayAt.current = null;
      }
    });
    return () => sub.remove();
  }, []);

  const unlock = async (id: string, pin: string): Promise<UnlockResult> => {
    const profile = ADMINS.find((a) => a.id === id);
    if (!profile) return { ok: false, reason: 'error' };
    if (guard.current.until > Date.now()) return { ok: false, reason: 'cooldown' };

    let hash: string;
    try {
      hash = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, pinMessage(id, pin));
    } catch {
      return { ok: false, reason: 'error' };
    }

    if (hash === profile.pinHash) {
      if (guard.current.fails || guard.current.until) saveGuard({ fails: 0, until: 0 });
      setAdmin(profile);
      return { ok: true };
    }
    const fails = guard.current.fails + 1;
    if (fails >= MAX_TRIES) {
      saveGuard({ fails: 0, until: Date.now() + COOLDOWN_MS });
      return { ok: false, reason: 'cooldown' };
    }
    saveGuard({ fails, until: 0 });
    return { ok: false, reason: 'wrong', triesLeft: MAX_TRIES - fails };
  };

  const lock = () => setAdmin(null);

  return <Ctx value={{ admin, cooldownLeft, unlock, lock }}>{children}</Ctx>;
}

export function useAdmin() {
  const ctx = use(Ctx);
  if (!ctx) throw new Error('useAdmin must be used inside <AdminProvider>');
  return ctx;
}
