/*
 * The Dashboard's lock: "Who's logging in?" → pick a profile → PIN pad.
 * Scouts never need this; Setup, Pit, Match and Queue stay open.
 */
import * as Haptics from 'expo-haptics';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { ADMINS, PIN_DIGITS, initials, type AdminProfile } from '@/config/admins';
import { useAdmin } from '@/state/admin';
import { useTheme } from '@/state/theme';
import { Enter } from '@/ui/Enter';
import { Icon } from '@/ui/Icon';
import { Press } from '@/ui/Press';
import { Hero, Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { radius, type Palette } from '@/ui/tokens';

const TINTS = ['accent', 'blue', 'ok', 'warn'] as const;

/** Each profile keeps the same colour everywhere (lock screen and dashboard). */
export function tintFor(id: string, c: Palette) {
  const i = Math.max(0, ADMINS.findIndex((a) => a.id === id));
  return c[TINTS[i % TINTS.length]];
}

export function Avatar({ profile, size }: { profile: AdminProfile; size: number }) {
  const { c } = useTheme();
  const tint = tintFor(profile.id, c);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: `${tint}24`,
        borderWidth: 1.5,
        borderColor: `${tint}66`,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <T size={Math.round(size * 0.36)} w={600} color={tint} ls={0.02}>
        {initials(profile.name)}
      </T>
    </View>
  );
}

export function DashboardLock() {
  const [profile, setProfile] = useState<AdminProfile | null>(null);
  return (
    <Screen>
      {profile ? <PinStep key={profile.id} profile={profile} onBack={() => setProfile(null)} /> : <ProfileStep onPick={setProfile} />}
    </Screen>
  );
}

function Eyebrow() {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name="lock" size={14} color={c.text3} strokeWidth={2} />
      <T size={12} w={600} color="text3" upper ls={0.08}>
        Admin dashboard
      </T>
    </View>
  );
}

function ProfileStep({ onPick }: { onPick: (p: AdminProfile) => void }) {
  const { c } = useTheme();
  return (
    <>
      <Enter i={1} style={{ gap: 10 }}>
        <Eyebrow />
        <Hero title="Who’s logging in?" sub="The dashboard is for scouting leads. Choose your profile, then enter your PIN." />
      </Enter>
      <Enter i={2}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }} accessibilityRole="list">
          {ADMINS.map((a) => (
            <Press
              key={a.id}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onPick(a);
              }}
              accessibilityRole="button"
              accessibilityLabel={`Log in as ${a.name}`}
              style={{
                flexGrow: 1,
                flexBasis: 140,
                alignItems: 'center',
                gap: 14,
                paddingVertical: 26,
                paddingHorizontal: 16,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: c.border,
                backgroundColor: c.surface,
              }}
              pressedStyle={{ backgroundColor: c.surfaceHover, borderColor: c.borderStrong }}>
              <Avatar profile={a} size={76} />
              <T size={16} w={600} center>
                {a.name}
              </T>
            </Press>
          ))}
        </View>
      </Enter>
      <Enter i={3}>
        <T size={13} color="text3" center>
          Scouting a match or a pit? Setup, Pit, Match and Queue don’t need a PIN.
        </T>
      </Enter>
    </>
  );
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'back'] as const;
const KEY_SIZE = 72;

function PinStep({ profile, onBack }: { profile: AdminProfile; onBack: () => void }) {
  const { c } = useTheme();
  const { unlock, cooldownLeft } = useAdmin();
  const reduceMotion = useReducedMotion();

  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [message, setMessage] = useState('');
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(resetTimer.current), []);

  const shakeX = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.get() }] }));

  const cooling = cooldownLeft > 0;
  const firstName = profile.name.split(/\s+/)[0];

  const submit = async (value: string) => {
    setBusy(true);
    const res = await unlock(profile.id, value);
    if (res.ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      return; // the dashboard replaces this screen
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    if (!reduceMotion) {
      shakeX.set(
        withSequence(
          withTiming(-12, { duration: 45 }),
          withRepeat(withTiming(12, { duration: 90 }), 3, true),
          withTiming(0, { duration: 45 }),
        ),
      );
    }
    setWrong(true);
    if (res.reason === 'wrong') setMessage(`Wrong PIN · ${res.triesLeft} ${res.triesLeft === 1 ? 'try' : 'tries'} left`);
    else if (res.reason === 'error') setMessage('Couldn’t check the PIN on this device. Try again.');
    else setMessage('');
    // Leave the red dots up for the shake, then clear for the next try.
    resetTimer.current = setTimeout(() => {
      setPin('');
      setWrong(false);
      setBusy(false);
    }, 520);
  };

  const press = (key: (typeof KEYS)[number]) => {
    if (busy || cooling || !key) return;
    Haptics.selectionAsync().catch(() => {});
    if (key === 'back') return setPin(pin.slice(0, -1));
    const next = (pin + key).slice(0, PIN_DIGITS);
    setPin(next);
    if (next.length === PIN_DIGITS) submit(next);
  };

  const dotColor = wrong ? c.bad : c.text;
  const status = cooling ? `Too many wrong PINs. Try again in ${cooldownLeft} s.` : message;

  return (
    <>
      <Enter i={1}>
        <Eyebrow />
      </Enter>
      <Enter i={2} style={{ alignItems: 'center', gap: 14 }}>
        <Avatar profile={profile} size={84} />
        <View style={{ alignItems: 'center', gap: 6 }}>
          <T size={28} w={600} ls={-0.03} center accessibilityRole="header">
            Hi, {firstName}
          </T>
          <T size={15} color="text2" center>
            Enter your {PIN_DIGITS}-digit PIN
          </T>
        </View>

        <Animated.View
          style={[{ flexDirection: 'row', gap: 16, paddingVertical: 10 }, shakeStyle]}
          accessible
          accessibilityLabel={`PIN, ${pin.length} of ${PIN_DIGITS} digits entered`}>
          {Array.from({ length: PIN_DIGITS }, (_, i) => {
            const filled = i < pin.length;
            return (
              <View
                key={i}
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  borderWidth: 1.5,
                  borderColor: filled ? dotColor : c.borderStrong,
                  backgroundColor: filled ? dotColor : 'transparent',
                }}
              />
            );
          })}
        </Animated.View>

        <T
          size={13}
          w={500}
          color={cooling ? c.warn : c.bad}
          center
          accessibilityLiveRegion="polite"
          style={{ minHeight: 20 }}>
          {status}
        </T>
      </Enter>

      <Enter i={3} style={{ alignItems: 'center' }}>
        <View
          style={{ width: KEY_SIZE * 3 + 22 * 2, flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, rowGap: 14, opacity: cooling ? 0.4 : 1 }}>
          {KEYS.map((key, i) =>
            key === '' ? (
              <View key={i} style={{ width: KEY_SIZE, height: KEY_SIZE }} />
            ) : (
              <Press
                key={i}
                onPress={() => press(key)}
                disabled={busy || cooling || (key === 'back' && !pin)}
                accessibilityRole="button"
                accessibilityLabel={key === 'back' ? 'Delete last digit' : key}
                scaleTo={0.92}
                style={{
                  width: KEY_SIZE,
                  height: KEY_SIZE,
                  borderRadius: KEY_SIZE / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: key === 'back' ? 'transparent' : c.surface,
                  borderWidth: key === 'back' ? 0 : 1,
                  borderColor: c.border,
                }}
                pressedStyle={{ backgroundColor: c.surfaceHover }}>
                {key === 'back' ? (
                  <Icon name="backspace" size={26} color={pin ? c.text2 : c.text3} />
                ) : (
                  <T size={26} w={500} mono>
                    {key}
                  </T>
                )}
              </Press>
            ),
          )}
        </View>
      </Enter>

      <Enter i={4} style={{ alignItems: 'center' }}>
        <Press
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={`Not ${firstName}? Switch profile`}
          hitSlop={8}
          style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
          <T size={14} w={500} color="text2">
            Not {firstName}? <T size={14} w={600}>Switch profile</T>
          </T>
        </Press>
      </Enter>
    </>
  );
}
