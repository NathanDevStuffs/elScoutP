import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/state/theme';
import { Icon, type IconName } from '@/ui/Icon';
import { Press } from '@/ui/Press';
import { Spinner } from '@/ui/Spinner';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

type Variant = 'default' | 'accent' | 'danger' | 'inverted';

/**
 * General button. `default` is the website's `.queue-btn` / `.save-name-btn`,
 * `accent` is the orange "Start camera"/"CSV" button, `inverted` is the
 * text-coloured "Saved" state.
 */
export function Button({
  label,
  onPress,
  icon,
  variant = 'default',
  size = 'md',
  block,
  disabled,
  style,
  accessibilityLabel,
}: {
  label: string;
  onPress?: () => void;
  icon?: IconName;
  variant?: Variant;
  size?: 'sm' | 'md';
  block?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  const bg = variant === 'accent' ? c.accent : variant === 'inverted' ? c.text : c.surface2;
  const border = variant === 'accent' ? c.accent : variant === 'inverted' ? c.text : c.borderStrong;
  const fg = variant === 'accent' ? c.accentInk : variant === 'inverted' ? c.bg : variant === 'danger' ? c.bad : c.text;
  const sm = size === 'sm';

  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled }}
      scaleTo={0.97}
      style={[
        {
          minHeight: sm ? 34 : 48,
          paddingHorizontal: sm ? 12 : 18,
          borderRadius: sm ? radius.sm : radius.md,
          borderWidth: 1,
          borderColor: border,
          backgroundColor: bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          opacity: disabled ? 0.5 : 1,
          alignSelf: block ? 'stretch' : 'auto',
        },
        style,
      ]}
      pressedStyle={{
        backgroundColor: variant === 'default' || variant === 'danger' ? c.surfaceHover : bg,
        borderColor: variant === 'danger' ? c.bad : border,
        opacity: variant === 'accent' || variant === 'inverted' ? 0.9 : 1,
      }}>
      {icon ? <Icon name={icon} size={sm ? 14 : 16} color={fg} strokeWidth={sm ? 2 : 1.5} /> : null}
      <T size={sm ? 13 : 14} w={600} color={fg} numberOfLines={1}>
        {label}
      </T>
    </Press>
  );
}

/** Square icon button (website `.theme-btn`). */
export function IconButton({
  icon,
  onPress,
  label,
  size = 40,
  color,
  style,
}: {
  icon: IconName;
  onPress: () => void;
  label: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { c } = useTheme();
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      scaleTo={0.96}
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius.sm,
          borderWidth: 1,
          borderColor: c.borderStrong,
          backgroundColor: c.surface,
          alignItems: 'center',
          justifyContent: 'center',
        },
        style,
      ]}
      pressedStyle={{ backgroundColor: c.surface2 }}>
      {({ pressed }) => <Icon name={icon} size={18} color={color ?? (pressed ? c.text : c.text2)} />}
    </Press>
  );
}

export type SubmitState = 'idle' | 'saving' | 'saved';

/** Full-width save button (website `.submit-btn`) with its spinner → check sequence. */
export function SubmitButton({
  label,
  savingLabel = 'Saving...',
  savedLabel = 'Saved',
  state,
  onPress,
  status,
}: {
  label: string;
  savingLabel?: string;
  savedLabel?: string;
  state: SubmitState;
  onPress: () => void;
  status?: string;
}) {
  const { c } = useTheme();
  const text = state === 'saving' ? savingLabel : state === 'saved' ? savedLabel : label;
  return (
    <View style={{ gap: 8 }}>
      <Press
        onPress={onPress}
        disabled={state !== 'idle'}
        accessibilityRole="button"
        accessibilityLabel={text}
        accessibilityState={{ busy: state === 'saving', disabled: state !== 'idle' }}
        scaleTo={0.985}
        style={{
          height: 52,
          borderRadius: radius.lg,
          backgroundColor: c.text,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: state === 'idle' ? 1 : 0.85,
        }}
        pressedStyle={{ opacity: 0.92 }}>
        {state === 'saving' ? (
          <Spinner color={c.bg} />
        ) : (
          <Icon name="check" size={18} color={c.bg} strokeWidth={state === 'saved' ? 2 : 1.5} />
        )}
        <T size={15} w={600} color={c.bg}>
          {text}
        </T>
      </Press>
      <T size={13} color="text2" center style={{ minHeight: 18 }} accessibilityLiveRegion="polite">
        {status ?? ''}
      </T>
    </View>
  );
}
