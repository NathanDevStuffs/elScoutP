/* Draws a QR code with react-native-svg (one path, crisp at any size). */
import { create } from 'qrcode';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

const QUIET = 4; // modules of white border the spec asks for

function qrPath(value: string): { d: string; size: number } {
  const { modules } = create(value, { errorCorrectionLevel: 'M' });
  const n = modules.size;
  let d = '';
  for (let r = 0; r < n; r++) {
    let c = 0;
    while (c < n) {
      if (!modules.get(r, c)) {
        c++;
        continue;
      }
      let run = 1;
      while (c + run < n && modules.get(r, c + run)) run++;
      d += `M${c + QUIET} ${r + QUIET}h${run}v1h-${run}z`;
      c += run;
    }
  }
  return { d, size: n + QUIET * 2 };
}

/** `size` is a maximum: it is rounded down so every module is a whole number of points (no blurry seams). */
export function QRCode({ value, size }: { value: string; size: number }) {
  const { d, size: modules } = useMemo(() => qrPath(value), [value]);
  const px = Math.max(1, Math.floor(size / modules)) * modules;
  return (
    <Svg width={px} height={px} viewBox={`0 0 ${modules} ${modules}`}>
      <Rect x={0} y={0} width={modules} height={modules} fill="#ffffff" />
      <Path d={d} fill="#000000" />
    </Svg>
  );
}
