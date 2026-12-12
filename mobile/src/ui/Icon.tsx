/*
 * Line icons drawn with react-native-svg. The paths are the same ones the
 * website uses inline, so the app looks identical.
 */
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';

type Shape =
  | { p: string }
  | { c: [number, number, number] }
  | { r: [number, number, number, number, number?] }
  | { e: [number, number, number, number] };

const ICONS = {
  // ---- from the website ----
  user: [{ c: [12, 8, 4] }, { p: 'M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6' }],
  wrench: [
    {
      p: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
    },
  ],
  gamepad: [{ r: [2, 6, 20, 12, 4] }, { p: 'M6 12h4M8 10v4M15 11h.01M18 13h.01' }],
  qr: [
    { r: [3, 3, 7, 7, 1] },
    { r: [14, 3, 7, 7, 1] },
    { r: [3, 14, 7, 7, 1] },
    { p: 'M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h3v3' },
  ],
  dashboard: [
    { r: [3, 3, 7, 9, 1.5] },
    { r: [14, 3, 7, 5, 1.5] },
    { r: [14, 12, 7, 9, 1.5] },
    { r: [3, 16, 7, 5, 1.5] },
  ],
  sun: [
    { c: [12, 12, 4] },
    {
      p: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
    },
  ],
  moon: [{ p: 'M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z' }],
  check: [{ p: 'M20 6L9 17l-5-5' }],
  arrowUpRight: [{ p: 'M7 17L17 7M7 7h10v10' }],
  camera: [
    { p: 'M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z' },
    { c: [12, 13, 4] },
  ],
  image: [{ r: [3, 3, 18, 18, 2] }, { c: [8.5, 8.5, 1.5] }, { p: 'M21 15l-5-5L5 21' }],
  database: [
    { e: [12, 5, 9, 3] },
    { p: 'M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5' },
    { p: 'M3 12c0 1.66 4 3 9 3s9-1.34 9-3' },
  ],
  // ---- extra icons for the app ----
  chevronLeft: [{ p: 'M15 18l-6-6 6-6' }],
  chevronRight: [{ p: 'M9 18l6-6-6-6' }],
  x: [{ p: 'M18 6L6 18M6 6l12 12' }],
  trash: [{ p: 'M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6' }],
  flash: [{ p: 'M13 2L3 14h9l-1 8 10-12h-9l1-8z' }],
  flip: [{ p: 'M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15' }],
  copy: [{ r: [9, 9, 13, 13, 2] }, { p: 'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1' }],
  share: [{ p: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13' }],
  download: [{ p: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3' }],
  edit: [{ p: 'M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z' }],
  minus: [{ p: 'M5 12h14' }],
  plus: [{ p: 'M12 5v14M5 12h14' }],
  search: [{ c: [11, 11, 7] }, { p: 'M21 21l-4.35-4.35' }],
  lock: [{ r: [4, 11, 16, 10, 2] }, { p: 'M8 11V7a4 4 0 0 1 8 0v4' }],
  backspace: [{ p: 'M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zM18 9l-6 6M12 9l6 6' }],
  laptop: [{ r: [3, 4, 18, 12, 2] }, { p: 'M1 20h22' }],
  wifi: [{ p: 'M5 12.55a11 11 0 0 1 14.08 0M1.42 9a16 16 0 0 1 21.16 0M8.53 16.11a6 6 0 0 1 6.95 0M12 20h.01' }],
  paste: [{ p: 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2' }, { r: [8, 2, 8, 4, 1] }],
} satisfies Record<string, Shape[]>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 20,
  color,
  strokeWidth = 1.5,
}: {
  name: IconName;
  size?: number;
  color: string;
  strokeWidth?: number;
}) {
  const shapes: Shape[] = ICONS[name];
  const common = { stroke: color, strokeWidth, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {shapes.map((s, i) => {
        if ('p' in s) return <Path key={i} d={s.p} {...common} />;
        if ('c' in s) return <Circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.c[2]} {...common} />;
        if ('e' in s) return <Ellipse key={i} cx={s.e[0]} cy={s.e[1]} rx={s.e[2]} ry={s.e[3]} {...common} />;
        const [x, y, w, h, rx = 0] = s.r;
        return <Rect key={i} x={x} y={y} width={w} height={h} rx={rx} {...common} />;
      })}
    </Svg>
  );
}
