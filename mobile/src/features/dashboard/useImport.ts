import * as Haptics from 'expo-haptics';

import { describe } from '@/lib/records';
import { useStore, type ImportResult, type LogStatus } from '@/state/store';
import { useToast } from '@/ui/Toast';

const HAPTIC: Record<LogStatus, Haptics.NotificationFeedbackType> = {
  ok: Haptics.NotificationFeedbackType.Success,
  dup: Haptics.NotificationFeedbackType.Warning,
  bad: Haptics.NotificationFeedbackType.Error,
};

/** A buzz for each scan result (the website beeps; a phone can buzz instead). */
export const buzz = (outcome: LogStatus) => Haptics.notificationAsync(HAPTIC[outcome]).catch(() => {});

/** store.importText plus the same toasts the website shows. */
export function useImport() {
  const { importText } = useStore();
  const toast = useToast();

  return (text: string, { quiet = false }: { quiet?: boolean } = {}): ImportResult => {
    const res = importText(text, { log: !quiet });
    if (!quiet) {
      if (res.added && res.updated) toast(`Added ${res.added}, updated ${res.updated} records`, 'ok');
      else if (res.added) toast(res.added === 1 && res.lastAdded ? `Added ${describe(res.lastAdded)}` : `Added ${res.added} records`, 'ok');
      else if (res.updated)
        toast(res.updated === 1 && res.lastUpdated ? `Updated ${describe(res.lastUpdated)}` : `Updated ${res.updated} records`, 'ok');
      else if (res.dupes) toast('Already scanned — skipped', 'warn');
      else toast(res.firstError ?? 'Nothing to import', 'bad');
    }
    return res;
  };
}
