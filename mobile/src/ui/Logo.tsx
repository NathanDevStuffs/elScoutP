/*
 * The El ScoutP logo, redrawn as vectors from the website's logo PNG
 * (scan brackets + three dots, the middle one orange). Sharp at any size.
 */
import Svg, { Circle, Path } from 'react-native-svg';

export const LOGO_NAVY = '#182a35';
export const LOGO_ORANGE = '#e65a2f';

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityLabel="El ScoutP logo">
      <Path
        d="M96 192V96h96M320 96h96v96M96 320v96h96M320 416h96v-96"
        stroke={LOGO_NAVY}
        strokeWidth={36}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <Circle cx={192} cy={256} r={22} fill={LOGO_NAVY} />
      <Circle cx={256} cy={256} r={22} fill={LOGO_ORANGE} />
      <Circle cx={320} cy={256} r={22} fill={LOGO_NAVY} />
    </Svg>
  );
}
