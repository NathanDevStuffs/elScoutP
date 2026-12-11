import type { ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown } from 'react-native-reanimated';

/**
 * Entrance animation for page sections: rise 16px and fade in, staggered by
 * 60ms (the website's GSAP `from({ y: 16, opacity: 0, stagger: 0.06 })`).
 * Skipped automatically when the phone's "reduce motion" setting is on.
 */
export function Enter({ i = 0, children, style }: { i?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <Animated.View
      style={style}
      entering={FadeInDown.duration(450)
        .delay(i * 60)
        .easing(Easing.out(Easing.cubic))
        .withInitialValues({ opacity: 0, transform: [{ translateY: 16 }] })}>
      {children}
    </Animated.View>
  );
}
