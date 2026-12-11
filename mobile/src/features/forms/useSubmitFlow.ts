import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';

import type { SubmitState } from '@/ui/Buttons';

/**
 * The website's save sequence: spinner + "Saving..." → check + "Saved" →
 * the next step (go back to Setup, or reset for the next match).
 */
export function useSubmitFlow() {
  const [state, setState] = useState<SubmitState>('idle');
  const [status, setStatus] = useState('');
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach(clearTimeout);
  }, []);

  const later = (ms: number, fn: () => void) => {
    timers.current.push(setTimeout(fn, ms));
  };

  const fail = (message: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    setStatus(message);
  };

  const run = ({
    saving,
    saved,
    onDone,
    savingMs = 700,
    savedMs = 900,
  }: {
    saving: string;
    saved: string;
    onDone: () => void;
    savingMs?: number;
    savedMs?: number;
  }) => {
    setState('saving');
    setStatus(saving);
    later(savingMs, () => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setState('saved');
      setStatus(saved);
      later(savedMs, onDone);
    });
  };

  const reset = () => {
    setState('idle');
    setStatus('');
  };

  return { state, status, fail, run, reset };
}
