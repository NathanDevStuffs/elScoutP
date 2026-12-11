import { createContext, use, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/state/theme';
import { T } from '@/ui/T';
import { BAR, radius } from '@/ui/tokens';

export type ToastKind = 'info' | 'ok' | 'warn' | 'bad';
type ToastItem = { id: number; message: string; kind: ToastKind };
type ToastFn = (message: string, kind?: ToastKind, ms?: number) => void;

const ToastContext = createContext<ToastFn>(() => {});

/** Small messages that float above the bottom bar (website `.toast`). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const show: ToastFn = (message, kind = 'info', ms = 2600) => {
    const id = nextId.current++;
    setItems((prev) => [...prev.slice(-2), { id, message, kind }]);
    setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), ms);
  };

  const edge = { info: c.accent, ok: c.ok, warn: c.warn, bad: c.bad };

  return (
    <ToastContext value={show}>
      {children}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: Math.max(BAR.gap, insets.bottom) + BAR.height + 12,
          alignItems: 'center',
          gap: 8,
        }}>
        {items.map((t) => (
          <Animated.View
            key={t.id}
            entering={FadeInDown.duration(220)}
            exiting={FadeOutDown.duration(250)}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={{
              maxWidth: 440,
              backgroundColor: c.surface2,
              borderWidth: 1,
              borderColor: c.borderStrong,
              borderLeftWidth: 4,
              borderLeftColor: edge[t.kind],
              borderRadius: radius.sm,
              paddingVertical: 10,
              paddingHorizontal: 16,
              boxShadow: '0px 8px 24px rgba(0, 0, 0, 0.35)',
            }}>
            <T size={14} w={500}>
              {t.message}
            </T>
          </Animated.View>
        ))}
      </View>
    </ToastContext>
  );
}

export const useToast = () => use(ToastContext);
