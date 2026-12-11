/*
 * QR Queue — the sheets saved on this phone, shown as QR codes for the
 * scouting lead's Dashboard to scan. (The website's queue.html is still an
 * empty page; this is the working version.) "Edit" reopens a sheet in its form;
 * saving there replaces the code here, and the Dashboard swaps in the new copy.
 */
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Haptics from 'expo-haptics';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { QueueRow } from '@/features/QueueRow';
import { confirmAsync } from '@/lib/confirm';
import { copyText } from '@/lib/files';
import { describe, shortTitle } from '@/lib/records';
import { timeAgo } from '@/lib/time';
import { useStore, type QueueItem } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Button, IconButton } from '@/ui/Buttons';
import { Card, EmptyBox } from '@/ui/Card';
import { Enter } from '@/ui/Enter';
import { Icon } from '@/ui/Icon';
import { QRCode } from '@/ui/QRCode';
import { Hero, Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { SHELL_WIDTH, radius } from '@/ui/tokens';
import { useToast } from '@/ui/Toast';

const AWAKE_TAG = 'qr-queue';

export default function QueueScreen() {
  const { c } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const { width } = useWindowDimensions();
  const { queue, setScanned, removeFromQueue, clearScanned } = useStore();
  const params = useLocalSearchParams<{ item?: string; t?: string }>();

  // Keep the screen on while codes are being shown.
  useFocusEffect(
    useCallback(() => {
      activateKeepAwakeAsync(AWAKE_TAG).catch(() => {});
      return () => {
        deactivateKeepAwake(AWAKE_TAG).catch(() => {});
      };
    }, []),
  );

  // Waiting sheets first (oldest first), then the ones already scanned.
  const pending = queue.filter((q) => !q.scannedAt).sort((a, b) => a.createdAt - b.createdAt);
  const scanned = queue.filter((q) => q.scannedAt).sort((a, b) => (b.scannedAt ?? 0) - (a.scannedAt ?? 0));
  const ordered = [...pending, ...scanned];

  // Which sheet is showing. Opening one from Setup passes ?item=…&t=… and wins
  // over an earlier pick; paging or tapping a row picks a new one.
  const paramKey = params.item ? `${params.item}:${params.t ?? ''}` : '';
  const [pick, setPick] = useState<{ id: string; under: string } | null>(null);
  const wanted = pick && pick.under === paramKey ? pick.id : params.item ?? pick?.id;
  const found = ordered.findIndex((q) => q.id === wanted);
  const index = found < 0 ? 0 : found;
  const current: QueueItem | undefined = ordered[index];
  const select = (id: string | undefined) => {
    if (id) setPick({ id, under: paramKey });
  };

  const qrSize = Math.min(300, Math.min(width - 32, SHELL_WIDTH) - 40 - 24);

  const markScanned = (item: QueueItem) => {
    const next = pending.find((p) => p.id !== item.id && p.createdAt >= item.createdAt) ?? pending.find((p) => p.id !== item.id);
    setScanned(item.id, true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    select(next?.id ?? item.id);
    toast(next ? 'Marked as scanned — showing the next one' : 'All sheets scanned', 'ok');
  };

  const remove = async (item: QueueItem) => {
    const warn = item.scannedAt ? '' : "\n\nIt hasn't been scanned yet, so its data will be lost.";
    if (!(await confirmAsync('Delete this sheet?', `${describe(item.record)}${warn}`))) return;
    removeFromQueue(item.id);
    toast('Sheet deleted', 'warn');
  };

  const clearDone = async () => {
    const n = scanned.length;
    if (!(await confirmAsync('Clear scanned sheets?', `Remove the ${n} sheet${n === 1 ? '' : 's'} already scanned from this phone?`, 'Clear')))
      return;
    clearScanned();
    toast(`Cleared ${n} scanned sheet${n === 1 ? '' : 's'}`);
  };

  return (
    <Screen>
      <Enter i={1}>
        <Hero title="QR Queue" />
      </Enter>

      {!current ? (
        <Enter i={2}>
          <Card>
            <EmptyBox>
              <Icon name="qr" size={20} color={c.text3} />
              <T size={14} color="text2" style={{ flex: 1 }}>
                No submissions queued yet.
              </T>
            </EmptyBox>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button label="Pit Scouting" icon="wrench" style={{ flex: 1 }} onPress={() => router.navigate('/pit')} />
              <Button label="Match Scouting" icon="gamepad" style={{ flex: 1 }} onPress={() => router.navigate('/match')} />
            </View>
          </Card>
        </Enter>
      ) : (
        <>
          <Enter i={2}>
            <Card gap={16}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T size={17} w={600} numberOfLines={1}>
                    {shortTitle(current.record)}
                  </T>
                  <T size={13} color="text2" numberOfLines={1}>
                    {[
                      current.record.scout,
                      timeAgo(current.createdAt),
                      current.record.edited ? `edited ${timeAgo(current.record.edited * 1000)}` : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </T>
                </View>
                <StatusPill scanned={!!current.scannedAt} />
              </View>

              <View
                style={{
                  alignSelf: 'center',
                  padding: 12,
                  borderRadius: radius.md,
                  backgroundColor: '#ffffff',
                  opacity: current.scannedAt ? 0.55 : 1,
                }}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`QR code for ${shortTitle(current.record)}`}>
                <QRCode value={current.wire} size={qrSize} />
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <IconButton
                  icon="chevronLeft"
                  label="Previous sheet"
                  size={44}
                  onPress={() => select(ordered[(index - 1 + ordered.length) % ordered.length]?.id)}
                />
                <View style={{ alignItems: 'center' }}>
                  <T size={15} w={600} mono>{`${index + 1} / ${ordered.length}`}</T>
                  <T size={12} color="text2">
                    {pending.length ? `${pending.length} waiting` : 'All scanned'}
                  </T>
                </View>
                <IconButton
                  icon="chevronRight"
                  label="Next sheet"
                  size={44}
                  onPress={() => select(ordered[(index + 1) % ordered.length]?.id)}
                />
              </View>

              {current.scannedAt ? (
                <Button label="Not scanned yet" block onPress={() => setScanned(current.id, false)} />
              ) : (
                <Button label="Mark as scanned" icon="check" variant="accent" block onPress={() => markScanned(current)} />
              )}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button
                  label="Edit sheet"
                  icon="edit"
                  style={{ flex: 1 }}
                  onPress={() =>
                    router.navigate({
                      pathname: current.record.kind === 'match' ? '/match' : '/pit',
                      params: { edit: current.id, t: String(Date.now()) },
                    })
                  }
                />
                <IconButton
                  icon="copy"
                  label="Copy the code's text"
                  size={48}
                  onPress={async () => {
                    toast((await copyText(current.wire)) ? 'Code text copied — paste it on the Dashboard' : 'Copy failed', 'ok');
                  }}
                />
                <IconButton icon="trash" label="Delete this sheet" size={48} color={c.bad} onPress={() => remove(current)} />
              </View>
              <T size={12} color="text3" center>
                Won&apos;t scan? Turn the screen brightness up, or copy the text and paste it on the Dashboard.
              </T>
            </Card>
          </Enter>

          <Enter i={3}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <T size={15} w={600}>
                  On this device{' '}
                  <T size={13} mono color="text2">
                    {queue.length}
                  </T>
                </T>
                {scanned.length ? <Button label="Clear scanned" size="sm" onPress={clearDone} /> : null}
              </View>
              <View style={{ gap: 8 }}>
                {ordered.map((item) => (
                  <QueueRow key={item.id} item={item} selected={item.id === current.id} onPress={() => select(item.id)} />
                ))}
              </View>
            </Card>
          </Enter>
        </>
      )}
    </Screen>
  );
}

function StatusPill({ scanned }: { scanned: boolean }) {
  const { c } = useTheme();
  const color = scanned ? c.ok : c.accent;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: color,
      }}>
      {scanned ? <Icon name="check" size={12} color={color} strokeWidth={2} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />}
      <T size={12} w={600} color={color}>
        {scanned ? 'Scanned' : 'Waiting'}
      </T>
    </View>
  );
}
