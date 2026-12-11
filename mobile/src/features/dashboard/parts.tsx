/* Small building blocks shared by the dashboard sections. */
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/state/theme';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

/** Title on the left, a note or a control on the right. */
export function SectionHead({ title, right, note }: { title: string; right?: ReactNode; note?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <View style={{ flexShrink: 1, gap: 2 }}>
        <T size={17} w={600} ls={-0.01} accessibilityRole="header">
          {title}
        </T>
        {note ? (
          <T size={12} color="text3">
            {note}
          </T>
        ) : null}
      </View>
      {right}
    </View>
  );
}

/** "US" / "PIT" badges next to a team number. */
export function Tag({ label, strong }: { label: string; strong?: boolean }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 5,
        backgroundColor: strong ? c.accent : c.surface2,
        borderWidth: 1,
        borderColor: strong ? c.accent : c.borderStrong,
      }}>
      <T size={9} w={700} mono color={strong ? c.accentInk : c.text2}>
        {label}
      </T>
    </View>
  );
}

/** "Auto 3.4" pill. */
export function StatChip({ label, value }: { label: string; value: string }) {
  const { c } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        backgroundColor: c.surface2,
        borderWidth: 1,
        borderColor: c.border,
      }}>
      <T size={12} color="text2">
        {label}
      </T>
      <T size={12} w={700} mono>
        {value}
      </T>
    </View>
  );
}

/** "Covers our Auto" / "Disabled in 2 of 5" pill: green dot for a plus, amber for a worry. */
export function Reason({ label, warn }: { label: string; warn?: boolean }) {
  const { c } = useTheme();
  const tone = warn ? c.warn : c.ok;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surface2,
      }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: tone }} />
      <T size={12} w={500} color={warn ? c.warn : c.text}>
        {label}
      </T>
    </View>
  );
}

/** Label … value rows (website `.kv`). */
export function KeyValues({ rows }: { rows: { label: string; value: string; tone?: string }[] }) {
  const { c } = useTheme();
  return (
    <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
      {rows.map((r, i) => (
        <View
          key={r.label + i}
          style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            paddingHorizontal: 12,
            paddingVertical: 9,
            backgroundColor: i % 2 ? c.surface : c.surface2,
          }}>
          <T size={13} color="text2" style={{ flexShrink: 1 }}>
            {r.label}
          </T>
          <T size={13} w={600} color={r.tone ?? c.text} style={{ flexShrink: 1, textAlign: 'right' }}>
            {r.value}
          </T>
        </View>
      ))}
    </View>
  );
}

export function Muted({ children }: { children: ReactNode }) {
  return (
    <T size={14} color="text2">
      {children}
    </T>
  );
}
