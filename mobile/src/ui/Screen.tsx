import { useRouter } from 'expo-router';
import type { ReactNode, Ref } from 'react';
import { KeyboardAvoidingView, ScrollView, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '@/state/theme';
import { IconButton } from '@/ui/Buttons';
import { Enter } from '@/ui/Enter';
import { Logo } from '@/ui/Logo';
import { Press } from '@/ui/Press';
import { T } from '@/ui/T';
import { BAR, SHELL_WIDTH, WIDE_WIDTH, radius } from '@/ui/tokens';

/**
 * A page: brand strip on top, content in a centred column (520 wide, like the
 * website's `.shell`), and room at the bottom for the floating tab bar.
 */
export function Screen({
  children,
  wide,
  scrollRef,
}: {
  children: ReactNode;
  wide?: boolean;
  scrollRef?: Ref<ScrollViewInstance>;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingTop: insets.top + 16,
          paddingHorizontal: 16 + Math.max(insets.left, insets.right),
          paddingBottom: Math.max(BAR.gap, insets.bottom) + BAR.height + 34,
        }}>
        <View style={{ width: '100%', maxWidth: wide ? WIDE_WIDTH : SHELL_WIDTH, alignSelf: 'center', gap: 24 }}>
          <Enter i={0}>
            <BrandBar />
          </Enter>
          {children}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Logo + "El ScoutP" on the left, light/dark switch on the right (website `.brand-bar`). */
export function BrandBar() {
  const { c, name, toggle } = useTheme();
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
      <Press
        onPress={() => router.navigate('/')}
        accessibilityRole="link"
        accessibilityLabel="El ScoutP, go to Setup"
        scaleTo={0.98}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: radius.sm,
            backgroundColor: '#ffffff',
            borderWidth: 1,
            borderColor: c.borderStrong,
            alignItems: 'center',
            justifyContent: 'center',
          }}>
          <Logo size={28} />
        </View>
        <T size={15} w={600} ls={-0.02}>
          El ScoutP
        </T>
      </Press>
      <IconButton
        icon={name === 'light' ? 'moon' : 'sun'}
        label={name === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
        onPress={toggle}
      />
    </View>
  );
}

/** Big page title + optional subtitle (website `.hero`). */
export function Hero({ title, sub }: { title: string; sub?: string }) {
  const { width } = useWindowDimensions();
  // CSS: font-size: clamp(2rem, 8vw, 2.5rem)
  const size = Math.round(Math.min(40, Math.max(32, width * 0.08)));
  return (
    <View style={{ gap: 8, paddingTop: 4 }}>
      <T size={size} w={600} ls={-0.03} lh={1.08} accessibilityRole="header">
        {title}
      </T>
      {sub ? (
        <T size={15} color="text2" style={{ maxWidth: 360 }}>
          {sub}
        </T>
      ) : null}
    </View>
  );
}
