import { JetBrainsMono_400Regular } from '@expo-google-fonts/jetbrains-mono/400Regular';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { SpaceGrotesk_400Regular } from '@expo-google-fonts/space-grotesk/400Regular';
import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk/600SemiBold';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, ThemeProvider as NavigationTheme } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AdminProvider } from '@/state/admin';
import { StoreProvider, useStore } from '@/state/store';
import { ThemeProvider, useTheme } from '@/state/theme';
import { BottomBar } from '@/ui/BottomBar';
import { ToastProvider } from '@/ui/Toast';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <StoreProvider>
          <AdminProvider>
            <AppShell fontsReady={fontsLoaded || !!fontError} />
          </AdminProvider>
        </StoreProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

function AppShell({ fontsReady }: { fontsReady: boolean }) {
  const { c, name, ready } = useTheme();
  const { hydrated } = useStore();
  const allReady = fontsReady && ready && hydrated;

  useEffect(() => {
    if (allReady) SplashScreen.hideAsync().catch(() => {});
  }, [allReady]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  if (!allReady) return null;

  const base = name === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: c.bg, card: c.surface, text: c.text, border: c.border, primary: c.accent },
  };

  return (
    <NavigationTheme value={navTheme}>
      <ToastProvider>
        <Tabs
          tabBar={(props) => <BottomBar {...props} />}
          screenOptions={{ headerShown: false, animation: 'fade', sceneStyle: { backgroundColor: c.bg } }}>
          <Tabs.Screen name="index" options={{ title: 'Setup' }} />
          <Tabs.Screen name="pit" options={{ title: 'Pit' }} />
          <Tabs.Screen name="match" options={{ title: 'Match' }} />
          <Tabs.Screen name="queue" options={{ title: 'Queue' }} />
          <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
        </Tabs>
        <StatusBar style={name === 'dark' ? 'light' : 'dark'} />
      </ToastProvider>
    </NavigationTheme>
  );
}
