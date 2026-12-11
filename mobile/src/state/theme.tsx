import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import { KEYS, readJSON, writeJSON } from '@/lib/storage';
import { palettes, type Palette, type ThemeName } from '@/ui/tokens';

type ThemeValue = {
  name: ThemeName;
  c: Palette;
  ready: boolean;
  toggle: () => void;
};

const ThemeContext = createContext<ThemeValue>({
  name: 'dark',
  c: palettes.dark,
  ready: false,
  toggle: () => {},
});

/** Dark by default, like the website. The choice is remembered on this device. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [name, setName] = useState<ThemeName>('dark');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    readJSON<ThemeName>(KEYS.theme, 'dark').then((saved) => {
      if (!alive) return;
      setName(saved === 'light' ? 'light' : 'dark');
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const toggle = () => {
    const next: ThemeName = name === 'dark' ? 'light' : 'dark';
    setName(next);
    writeJSON(KEYS.theme, next);
  };

  return <ThemeContext value={{ name, c: palettes[name], ready, toggle }}>{children}</ThemeContext>;
}

export const useTheme = () => use(ThemeContext);
