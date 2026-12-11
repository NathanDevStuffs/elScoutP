import type { ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/state/theme';
import { radius } from '@/ui/tokens';

/** The website's `.card`: surface, hairline border, 20px corners, 20px padding. */
export function Card({ children, style, gap = 12 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: radius.lg,
          padding: 20,
          gap,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

/** A dashed "nothing here yet" box (website `.queue-empty` / `.empty`). */
export function EmptyBox({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View
      style={[
        {
          borderWidth: 1,
          borderStyle: 'dashed',
          borderColor: c.borderStrong,
          borderRadius: radius.md,
          padding: 16,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
        },
        style,
      ]}>
      {children}
    </View>
  );
}
