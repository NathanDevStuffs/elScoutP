import { Text, type TextProps } from 'react-native';

import { useTheme } from '@/state/theme';
import { fontFamily, type Palette, type Weight } from '@/ui/tokens';

type ColorKey = keyof Palette;

export type TProps = TextProps & {
  size?: number;
  w?: Weight;
  mono?: boolean;
  /** A palette key (text, text2, accent …) or any colour string. */
  color?: ColorKey | (string & {});
  /** Letter spacing in em, like the CSS (e.g. -0.02). */
  ls?: number;
  /** Line height as a multiple of the font size. */
  lh?: number;
  upper?: boolean;
  center?: boolean;
};

/** Text in the El ScoutP type system: Space Grotesk, or JetBrains Mono for numbers. */
export function T({ size = 15, w = 400, mono, color = 'text', ls, lh, upper, center, style, ...rest }: TProps) {
  const { c } = useTheme();
  const resolved = color in c ? (c[color as ColorKey] as string) : color;
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: fontFamily(w, mono),
          fontSize: size,
          color: resolved,
          fontVariant: mono ? ['tabular-nums'] : undefined,
          letterSpacing: ls === undefined ? undefined : ls * size,
          lineHeight: lh === undefined ? undefined : Math.round(lh * size),
          textTransform: upper ? 'uppercase' : undefined,
          textAlign: center ? 'center' : undefined,
        },
        style,
      ]}
    />
  );
}
