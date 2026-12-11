/*
 * Tap-to-pick controls (website `.chip-btn`, `.seg-btn`, `.rating-btn`):
 * 44 tall, 14px corners; the picked one flips to text-on-background.
 */
import * as Haptics from 'expo-haptics';
import { Children, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/state/theme';
import { Icon } from '@/ui/Icon';
import { Input } from '@/ui/Field';
import { Press } from '@/ui/Press';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

export type Opt = { value: string; label: string };

export function OptionButton({
  label,
  selected,
  onPress,
  mono,
  role = 'radio',
  tint,
  style,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  mono?: boolean;
  role?: 'radio' | 'checkbox' | 'button';
  /** Colour when picked instead of the usual text colour (alliance Red/Blue). */
  tint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  const onBg = tint ? '#ffffff' : c.bg;
  return (
    <Press
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onPress();
      }}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'checkbox' ? { checked: selected } : { selected, checked: selected }}
      style={[
        {
          height: 44,
          paddingHorizontal: 12,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: selected ? tint ?? c.text : c.borderStrong,
          backgroundColor: selected ? tint ?? c.text : c.surface2,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
      pressedStyle={selected ? undefined : { backgroundColor: c.surfaceHover }}>
      {({ pressed }) => (
        <T size={14} w={selected ? 600 : 500} mono={mono} color={selected ? onBg : pressed ? c.text : c.text2} numberOfLines={1}>
          {label}
        </T>
      )}
    </Press>
  );
}

/** Equal-width cells, `columns` per row, 8px apart (CSS grid repeat(n, 1fr)). */
export function Grid({ columns, children, gap = 8 }: { columns: number; children: ReactNode; gap?: number }) {
  const items = Children.toArray(children);
  const rows: ReactNode[][] = [];
  for (let i = 0; i < items.length; i += columns) rows.push(items.slice(i, i + columns));
  return (
    <View style={{ gap }}>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row', gap }}>
          {row.map((item, i) => (
            <View key={i} style={{ flex: 1, minWidth: 0 }}>
              {item}
            </View>
          ))}
          {/* keep the last row's cells the same width as the others */}
          {Array.from({ length: columns - row.length }, (_, i) => (
            <View key={`pad${i}`} style={{ flex: 1 }} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** Pick one. `otherOption` swaps that cell for a text box when picked (website Drivetrain "Other"). */
export function ChoiceGroup({
  options,
  value,
  onChange,
  columns = 2,
  mono,
  label,
  otherOption,
  otherText,
  onOtherText,
  otherPlaceholder,
}: {
  options: Opt[];
  value: string | undefined;
  onChange: (v: string | undefined) => void;
  columns?: number;
  mono?: boolean;
  label: string;
  otherOption?: string;
  otherText?: string;
  onOtherText?: (t: string) => void;
  otherPlaceholder?: string;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Grid columns={columns}>
        {options.map((o) =>
          otherOption && o.value === otherOption && value === otherOption ? (
            <Input
              key={o.value}
              variant="chip"
              autoFocus
              value={otherText ?? ''}
              onChangeText={onOtherText}
              placeholder={otherPlaceholder}
              accessibilityLabel={`Custom ${label.toLowerCase()}`}
              autoComplete="off"
            />
          ) : (
            <OptionButton
              key={o.value}
              label={o.label}
              mono={mono}
              selected={value === o.value}
              onPress={() => onChange(value === o.value ? undefined : o.value)}
            />
          ),
        )}
      </Grid>
    </View>
  );
}

/** Pick any. Options in `exclusive` (e.g. "None") clear the others, and the others clear them. */
export function MultiGroup({
  options,
  values,
  onChange,
  columns = 2,
  exclusive = [],
  label,
}: {
  options: Opt[];
  values: string[];
  onChange: (v: string[]) => void;
  columns?: number;
  exclusive?: string[];
  label: string;
}) {
  const toggle = (v: string) => {
    if (values.includes(v)) return onChange(values.filter((x) => x !== v));
    if (exclusive.includes(v)) return onChange([v]);
    onChange([...values.filter((x) => !exclusive.includes(x)), v]);
  };
  return (
    <View accessibilityLabel={label}>
      <Grid columns={columns}>
        {options.map((o) => (
          <OptionButton key={o.value} role="checkbox" label={o.label} selected={values.includes(o.value)} onPress={() => toggle(o.value)} />
        ))}
      </Grid>
    </View>
  );
}

/** 1 … max in one row, monospace (website `.rating-group`). */
export function RatingGroup({
  max = 5,
  value,
  onChange,
  label,
}: {
  max?: number;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  label: string;
}) {
  const opts = Array.from({ length: max }, (_, i) => i + 1);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Grid columns={max}>
        {opts.map((n) => (
          <OptionButton key={n} label={String(n)} mono selected={value === n} onPress={() => onChange(value === n ? undefined : n)} />
        ))}
      </Grid>
    </View>
  );
}

/** Yes / No (website `.seg-group`). */
export function YesNo({ value, onChange, label }: { value: boolean | undefined; onChange: (v: boolean) => void; label: string }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label}>
      <Grid columns={2}>
        <OptionButton label="Yes" selected={value === true} onPress={() => onChange(true)} />
        <OptionButton label="No" selected={value === false} onPress={() => onChange(false)} />
      </Grid>
    </View>
  );
}

/**
 * − 3 + counter. Default is the compact pill-buttons look; `fill` is the
 * website's `.stepper` (one bordered box, full column width), and `compact`
 * its shorter `.stepper--compact`.
 */
export function Stepper({
  value,
  onChange,
  min = 0,
  max = 999,
  label,
  fill,
  compact,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
  fill?: boolean;
  compact?: boolean;
}) {
  const { c } = useTheme();
  const boxed = fill || compact;
  const btnW = boxed ? (compact ? 40 : 44) : 52;
  const btn = (icon: 'minus' | 'plus', disabled: boolean, next: number, a11y: string) => (
    <Press
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onChange(next);
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      style={
        boxed
          ? { width: btnW, height: '100%', alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }
          : {
              width: 52,
              height: 44,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: c.borderStrong,
              backgroundColor: c.surface2,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: disabled ? 0.4 : 1,
            }
      }
      pressedStyle={{ backgroundColor: c.surfaceHover }}>
      <Icon name={icon} size={18} color={boxed ? c.text2 : c.text} strokeWidth={boxed ? 1.5 : 2} />
    </Press>
  );
  return (
    <View
      style={
        boxed
          ? {
              flexDirection: 'row',
              alignItems: 'center',
              alignSelf: 'stretch',
              height: compact ? 44 : 48,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: c.borderStrong,
              backgroundColor: c.surface2,
              overflow: 'hidden',
            }
          : { flexDirection: 'row', alignItems: 'center', gap: 8 }
      }
      accessible
      accessibilityLabel={`${label}: ${value}`}
      accessibilityRole="adjustable"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'increment') onChange(Math.min(max, value + 1));
        if (e.nativeEvent.actionName === 'decrement') onChange(Math.max(min, value - 1));
      }}>
      {btn('minus', value <= min, Math.max(min, value - 1), `Less ${label}`)}
      <T size={boxed ? 16 : 20} w={600} mono center style={boxed ? { flex: 1, minWidth: 0 } : { minWidth: 44 }}>
        {value}
      </T>
      {btn('plus', value >= max, Math.min(max, value + 1), `More ${label}`)}
    </View>
  );
}
