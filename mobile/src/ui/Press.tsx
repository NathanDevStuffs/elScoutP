import { useState, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export type PressProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  /** Extra style while a finger is down (the website's :hover/:active colours). */
  pressedStyle?: StyleProp<ViewStyle>;
  /** Shrink while pressed, like the website's `transform: scale(0.97)` on :active. */
  scaleTo?: number;
  children?: ReactNode | ((state: { pressed: boolean }) => ReactNode);
};

export function Press({ style, pressedStyle, scaleTo = 0.97, children, onPressIn, onPressOut, ...rest }: PressProps) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        setPressed(true);
        scale.set(withTiming(scaleTo, { duration: 120 }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        scale.set(withTiming(1, { duration: 180 }));
        onPressOut?.(e);
      }}
      style={[style, pressed && pressedStyle, anim]}>
      {typeof children === 'function' ? children({ pressed }) : children}
    </AnimatedPressable>
  );
}
