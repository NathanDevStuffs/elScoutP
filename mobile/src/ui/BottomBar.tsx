/*
 * The floating bottom bar from the website (Setup · Pit · Match · Queue ·
 * Dashboard): a rounded shell with a pill that slides to the current tab.
 * Like the website you can tap a tab, or drag the pill along the bar — it
 * squashes while held ("liquid stretch") and springs into place on release.
 */
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/state/theme';
import { Icon, type IconName } from '@/ui/Icon';
import { T } from '@/ui/T';
import { BAR } from '@/ui/tokens';

const TABS: Record<string, { label: string; icon: IconName }> = {
  index: { label: 'Setup', icon: 'user' },
  pit: { label: 'Pit', icon: 'wrench' },
  match: { label: 'Match', icon: 'gamepad' },
  queue: { label: 'Queue', icon: 'qr' },
  dashboard: { label: 'Dashboard', icon: 'dashboard' },
};

// GSAP "back.out(1.4)": a quick move with a small overshoot.
const SETTLE = { damping: 15, stiffness: 220, mass: 0.9 };
const BORDER = 1.5;

export function BottomBar({ state, descriptors, emitter, navigateToTab, insets: navInsets }: BottomTabBarProps) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const routes = state.routes;
  const count = routes.length;

  const [shellWidth, setShellWidth] = useState(0);
  // Inside the 1.5px border and the 6px side padding, each tab gets an equal slot.
  const tabW = shellWidth > 0 ? (shellWidth - BORDER * 2 - BAR.pad * 2) / count : 0;
  // While dragging, the tab under the pill lights up before you let go.
  const [dragHover, setDragHover] = useState<number | null>(null);
  const hovered = dragHover ?? state.index;

  const x = useSharedValue(0);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);

  // Gesture callbacks read the latest values from here.
  const live = useRef({ index: state.index, tabW, startX: 0, dx: 0 });
  useEffect(() => {
    live.current.index = state.index;
    live.current.tabW = tabW;
  }, [state.index, tabW]);

  // Slide to the active tab when it changes (tapping a card on Setup, etc.).
  useEffect(() => {
    if (!tabW) return;
    const target = state.index * tabW;
    x.set(reduced ? target : withSpring(target, SETTLE));
  }, [state.index, tabW, reduced, x]);

  const go = (index: number) => {
    const route = routes[index];
    if (!route) return;
    const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (index !== live.current.index && !event.defaultPrevented) {
      Haptics.selectionAsync().catch(() => {});
      navigateToTab(route.key);
    }
  };

  const settle = (index: number) => {
    const w = live.current.tabW;
    setDragHover(null);
    sx.set(withSpring(1, SETTLE));
    sy.set(withSpring(1, SETTLE));
    x.set(reduced ? index * w : withSpring(index * w, SETTLE));
    go(index);
  };

  const clampX = (v: number) => Math.max(0, Math.min((count - 1) * live.current.tabW, v));

  const pan = usePanGesture({
    minDistance: 0,
    runOnJS: true,
    onBegin: () => {
      live.current.startX = live.current.index * live.current.tabW;
      live.current.dx = 0;
      if (!reduced) {
        sx.set(withTiming(1.08, { duration: 160 }));
        sy.set(withTiming(0.92, { duration: 160 }));
      }
    },
    onUpdate: (e) => {
      const w = live.current.tabW;
      if (w <= 0) return;
      live.current.dx = e.translationX;
      if (Math.abs(e.translationX) < 6) return;
      const px = clampX(live.current.startX + e.translationX);
      x.set(px);
      setDragHover(Math.round(px / w));
    },
    onFinalize: (e) => {
      const w = live.current.tabW;
      if (w <= 0) return;
      const dx = live.current.dx;
      // A tap picks the tab under the finger; a drag picks the tab nearest the pill.
      const target =
        Math.abs(dx) < 6
          ? Math.floor((e.x - BORDER - BAR.pad) / w)
          : Math.round(clampX(live.current.startX + dx) / w);
      settle(Math.max(0, Math.min(count - 1, target)));
    },
  });

  const pillStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { scaleX: sx.get() }, { scaleY: sy.get() }],
  }));

  const bottom = Math.max(BAR.gap, insets.bottom, navInsets.bottom);

  return (
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center', paddingHorizontal: 16 }}>
      <GestureDetector gesture={pan}>
        <View
          accessibilityRole="tablist"
          onLayout={(e: LayoutChangeEvent) => setShellWidth(e.nativeEvent.layout.width)}
          style={{
            width: '100%',
            maxWidth: BAR.maxWidth,
            height: BAR.height,
            borderRadius: BAR.height / 2,
            borderWidth: BORDER,
            borderColor: c.barBorder,
            backgroundColor: c.barBg,
            paddingHorizontal: BAR.pad,
            flexDirection: 'row',
            alignItems: 'center',
            boxShadow: c.barShadow,
          }}>
          {tabW > 0 ? (
            <Animated.View
              pointerEvents="none"
              style={[
                {
                  position: 'absolute',
                  // absolute children start inside the border; centre the pill in its slot
                  left: BAR.pad + 2,
                  top: (BAR.height - BORDER * 2 - BAR.pillHeight) / 2,
                  width: tabW - 4,
                  height: BAR.pillHeight,
                  borderRadius: BAR.pillHeight / 2,
                  backgroundColor: c.barPill,
                },
                pillStyle,
              ]}
            />
          ) : null}

          {routes.map((route, i) => {
            const meta = TABS[route.name] ?? { label: route.name, icon: 'dashboard' as IconName };
            const title = descriptors[route.key]?.options.title ?? meta.label;
            const active = i === hovered;
            const color = active ? c.barActive : c.barInactive;
            return (
              <View
                key={route.key}
                accessible
                accessibilityRole="tab"
                accessibilityLabel={title}
                accessibilityState={{ selected: i === state.index }}
                accessibilityActions={[{ name: 'activate' }]}
                onAccessibilityAction={() => go(i)}
                style={{ flex: 1, height: BAR.pillHeight, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                <Icon name={meta.icon} size={20} color={color} />
                <T size={10} w={active ? 700 : 500} ls={-0.02} color={color} numberOfLines={1}>
                  {title}
                </T>
              </View>
            );
          })}
        </View>
      </GestureDetector>
    </View>
  );
}
