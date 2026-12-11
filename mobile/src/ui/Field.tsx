import { useState, type ReactNode } from 'react';
import { TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { useTheme } from '@/state/theme';
import { T } from '@/ui/T';
import { fontFamily, radius } from '@/ui/tokens';

/** Label row with an optional badge on the right (website `.field-label` + `.field-badge`). */
export function FieldLabel({ label, badge, badgeMono }: { label: string; badge?: string; badgeMono?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <T size={14} w={500}>
        {label}
      </T>
      {badge ? (
        <T size={12} color="text3" mono={badgeMono}>
          {badge}
        </T>
      ) : null}
    </View>
  );
}

/** A labelled block (website `.field-block`). */
export function FieldBlock({
  label,
  badge,
  badgeMono,
  children,
  style,
}: {
  label?: string;
  badge?: string;
  badgeMono?: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View style={[{ gap: 8 }, style]}>
      {label ? <FieldLabel label={label} badge={badge} badgeMono={badgeMono} /> : null}
      {children}
    </View>
  );
}

type InputProps = TextInputProps & { mono?: boolean; height?: number; variant?: 'default' | 'chip' };

/**
 * Text box (website `.scout-input`): 48 tall, 14px corners, accent focus ring.
 * `variant="chip"` is the 44-tall inline "Other" box (`.chip-input`).
 */
export function Input({ mono, height, variant = 'default', style, onFocus, onBlur, multiline, ...rest }: InputProps) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  const chip = variant === 'chip';

  return (
    <TextInput
      {...rest}
      multiline={multiline}
      placeholderTextColor={c.text3}
      selectionColor={c.accent}
      cursorColor={c.accent}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        {
          height: multiline ? undefined : height ?? (chip ? 44 : 48),
          minHeight: multiline ? 96 : undefined,
          paddingHorizontal: chip ? 12 : 16,
          paddingVertical: multiline ? 12 : 0,
          borderRadius: radius.md,
          borderWidth: chip ? 1.5 : 1,
          borderColor: chip ? c.text : c.borderStrong,
          backgroundColor: c.surface2,
          color: c.text,
          fontFamily: fontFamily(multiline ? 400 : 500, mono),
          fontSize: chip ? 14 : multiline ? 15 : 16,
          textAlignVertical: multiline ? 'top' : 'center',
          outlineColor: c.accent,
          outlineWidth: focused ? 2 : 0,
          outlineOffset: 2,
          outlineStyle: 'solid',
        },
        style,
      ]}
    />
  );
}
