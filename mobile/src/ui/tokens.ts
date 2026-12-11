/* Design tokens — the same values as the website's css/home.css. */

export type ThemeName = 'dark' | 'light';

export type Palette = {
  bg: string;
  surface: string;
  surface2: string;
  surfaceHover: string;
  border: string;
  borderStrong: string;
  /** Input border while hovered/pressed (website: rgba(…, 0.28)). */
  borderHover: string;
  text: string;
  text2: string;
  text3: string;
  accent: string;
  accentInk: string;
  barBg: string;
  barBorder: string;
  barPill: string;
  barActive: string;
  barInactive: string;
  barShadow: string | undefined;
  ok: string;
  warn: string;
  bad: string;
  red: string;
  blue: string;
  /** Row highlight for our own team. */
  ours: string;
  scrim: string;
};

export const palettes: Record<ThemeName, Palette> = {
  dark: {
    bg: '#0b0f14',
    surface: '#121820',
    surface2: '#18212b',
    surfaceHover: '#1e2936',
    border: 'rgba(226, 232, 240, 0.08)',
    borderStrong: 'rgba(226, 232, 240, 0.16)',
    borderHover: 'rgba(226, 232, 240, 0.28)',
    text: '#f1f5f9',
    text2: '#94a3b8',
    text3: '#64748b',
    accent: '#e5532d',
    accentInk: '#ffffff',
    barBg: 'rgba(18, 24, 32, 0.92)',
    barBorder: 'rgba(226, 232, 240, 0.14)',
    barPill: 'rgba(226, 232, 240, 0.14)',
    barActive: '#f1f5f9',
    barInactive: '#94a3b8',
    barShadow: '0px 12px 32px rgba(0, 0, 0, 0.32)',
    ok: '#34d399',
    warn: '#fbbf24',
    bad: '#f87171',
    red: '#f87171',
    blue: '#60a5fa',
    ours: 'rgba(229, 83, 45, 0.10)',
    scrim: 'rgba(0, 0, 0, 0.6)',
  },
  light: {
    bg: '#f4f6f8',
    surface: '#ffffff',
    surface2: '#eef2f6',
    surfaceHover: '#e5ebf1',
    border: 'rgba(22, 38, 48, 0.08)',
    borderStrong: 'rgba(22, 38, 48, 0.16)',
    borderHover: 'rgba(22, 38, 48, 0.28)',
    text: '#162630',
    text2: '#475569',
    text3: '#64748b',
    accent: '#e5532d',
    accentInk: '#ffffff',
    barBg: 'rgba(255, 255, 255, 0.96)',
    barBorder: '#dbe3ec',
    barPill: 'rgba(226, 232, 240, 0.8)',
    barActive: '#162630',
    barInactive: '#64748b',
    barShadow: undefined,
    ok: '#059669',
    warn: '#b45309',
    bad: '#dc2626',
    red: '#dc2626',
    blue: '#2563eb',
    ours: 'rgba(229, 83, 45, 0.08)',
    scrim: 'rgba(15, 23, 42, 0.45)',
  },
};

export const radius = { lg: 20, md: 14, sm: 10 } as const;

/** Max content width of a phone-style page (website .shell). */
export const SHELL_WIDTH = 520;
/** Max content width of the dashboard on tablets/laptops. */
export const WIDE_WIDTH = 1180;

/** Bottom bar geometry (website .bottom-bar-shell / .sliding-pill). */
export const BAR = { height: 70, pad: 6, pillHeight: 57, maxWidth: 420, gap: 16 } as const;

export type Weight = 400 | 500 | 600 | 700;

const SANS: Record<Weight, string> = {
  400: 'SpaceGrotesk_400Regular',
  500: 'SpaceGrotesk_500Medium',
  600: 'SpaceGrotesk_600SemiBold',
  700: 'SpaceGrotesk_700Bold',
};
const MONO: Record<Weight, string> = {
  400: 'JetBrainsMono_400Regular',
  500: 'JetBrainsMono_500Medium',
  600: 'JetBrainsMono_700Bold',
  700: 'JetBrainsMono_700Bold',
};

/** Custom fonts need one family per weight on Android, so pick the file by weight. */
export const fontFamily = (weight: Weight = 400, mono = false) => (mono ? MONO : SANS)[weight];
