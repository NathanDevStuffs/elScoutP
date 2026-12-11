import { View } from 'react-native';

import { shortTitle } from '@/lib/records';
import { timeAgo } from '@/lib/time';
import type { QueueItem } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Icon } from '@/ui/Icon';
import { Press } from '@/ui/Press';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

/** One saved sheet in a list: icon, "Match 12 · Team 4042", who/when, and its status. */
export function QueueRow({ item, onPress, selected }: { item: QueueItem; onPress: () => void; selected?: boolean }) {
  const { c } = useTheme();
  const r = item.record;
  const done = !!item.scannedAt;
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${shortTitle(r)}, ${done ? 'scanned' : 'waiting to be scanned'}`}
      accessibilityState={{ selected: !!selected }}
      scaleTo={0.98}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: radius.md,
        backgroundColor: c.surface2,
        borderWidth: 1,
        borderColor: selected ? c.text : c.border,
        opacity: done && !selected ? 0.7 : 1,
      }}
      pressedStyle={{ backgroundColor: c.surfaceHover }}>
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: radius.sm,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <Icon name={r.kind === 'match' ? 'gamepad' : 'wrench'} size={16} color={c.text} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T size={14} w={600} numberOfLines={1}>
          {shortTitle(r)}
        </T>
        <T size={12} color="text2" numberOfLines={1}>
          {[r.scout, timeAgo(item.createdAt), r.edited ? 'edited' : ''].filter(Boolean).join(' · ')}
        </T>
      </View>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingHorizontal: 8,
          paddingVertical: 3,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: done ? c.ok : c.borderStrong,
        }}>
        {done ? <Icon name="check" size={12} color={c.ok} strokeWidth={2} /> : null}
        <T size={11} w={500} mono color={done ? c.ok : c.text2}>
          {done ? 'Scanned' : 'Waiting'}
        </T>
      </View>
    </Press>
  );
}
