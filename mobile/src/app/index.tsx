/* Setup — the website's index.html (Scout Hub). */
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { QueueRow } from '@/features/QueueRow';
import { useStore } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Button } from '@/ui/Buttons';
import { Card, EmptyBox } from '@/ui/Card';
import { Enter } from '@/ui/Enter';
import { Input } from '@/ui/Field';
import { Icon, type IconName } from '@/ui/Icon';
import { Press } from '@/ui/Press';
import { Hero, Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

const SHOWN = 4;

export default function SetupScreen() {
  const { c } = useTheme();
  const router = useRouter();
  const { scoutName, setScoutName, queue } = useStore();
  const { width } = useWindowDimensions();

  const [draft, setDraft] = useState(scoutName);
  const [saved, setSaved] = useState(false);
  const [status, setStatus] = useState('');
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Save quietly when leaving this tab (the website saves when you pick Pit/Match).
  const latest = useRef({ draft, setScoutName });
  useEffect(() => {
    latest.current = { draft, setScoutName };
  });
  useFocusEffect(
    useCallback(
      () => () => {
        const name = latest.current.draft.trim();
        if (name) latest.current.setScoutName(name);
      },
      [],
    ),
  );
  useEffect(() => () => clearTimeout(resetTimer.current ?? undefined), []);

  /** Website `triggerSaveName(force)`: shows "Saved" for 1.6s. */
  const saveName = (force: boolean): boolean => {
    const name = draft.trim();
    if (resetTimer.current) clearTimeout(resetTimer.current);
    if (!name) {
      if (force) {
        setStatus('Enter a name first');
        resetTimer.current = setTimeout(() => setStatus(''), 1600);
      }
      return false;
    }
    setScoutName(name);
    setSaved(true);
    setStatus(`Saved as ${name}`);
    resetTimer.current = setTimeout(() => {
      setSaved(false);
      setStatus('');
    }, 1600);
    return true;
  };

  const openForm = (href: Href) => {
    Keyboard.dismiss();
    if (saveName(false)) setTimeout(() => router.navigate(href), 320);
    else router.navigate(href);
  };

  const pending = queue.filter((q) => !q.scannedAt);
  const shown = [...pending, ...queue.filter((q) => q.scannedAt)].slice(0, SHOWN);
  const small = width <= 380;

  return (
    <Screen>
      <Enter i={1}>
        <Hero title="Setup" sub="Enter your name, then choose pit or match scouting" />
      </Enter>

      <View style={{ gap: small ? 10 : 12 }}>
        <Enter i={2}>
          <Card>
            <T size={14} w={500} nativeID="scoutNameLabel">
              Your scout name
            </T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Input
                style={{ flex: 1, minWidth: 0 }}
                value={draft}
                onChangeText={setDraft}
                onBlur={() => saveName(false)}
                onSubmitEditing={() => saveName(true)}
                placeholder="e.g. Nathan Timothy Tran"
                autoComplete="name"
                textContentType="name"
                autoCapitalize="words"
                returnKeyType="done"
                accessibilityLabelledBy="scoutNameLabel"
                accessibilityLabel="Your scout name"
              />
              <Button
                label={saved ? 'Saved' : 'Save'}
                icon="check"
                variant={saved ? 'inverted' : 'default'}
                onPress={() => saveName(true)}
              />
            </View>
            <View style={{ minHeight: 18 }} accessibilityLiveRegion="polite">
              {status ? (
                <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)}>
                  <T size={13} color="text2">
                    {status}
                  </T>
                </Animated.View>
              ) : null}
            </View>
          </Card>
        </Enter>

        <View style={{ flexDirection: 'row', gap: small ? 10 : 12 }}>
          <Enter i={3} style={{ flex: 1 }}>
            <ActionCard title="Pit Scouting" icon="wrench" small={small} onPress={() => openForm('/pit')} />
          </Enter>
          <Enter i={4} style={{ flex: 1 }}>
            <ActionCard title="Match Scouting" icon="gamepad" small={small} primary onPress={() => openForm('/match')} />
          </Enter>
        </View>

        <Enter i={5}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 }}
                accessible
                accessibilityLabel={`Queued on this device${pending.length ? `, ${pending.length} waiting to be scanned` : ''}`}>
                {pending.length ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c.accent }} /> : null}
                <T size={15} w={600} style={{ flexShrink: 1 }}>
                  Queued on this device
                </T>
              </View>
              <Button label="Open QR Queue" size="sm" onPress={() => router.navigate('/queue')} />
            </View>

            {queue.length === 0 ? (
              <EmptyBox>
                <Icon name="qr" size={20} color={c.text3} />
                <T size={14} color="text2">
                  No submissions queued yet.
                </T>
              </EmptyBox>
            ) : (
              <View style={{ gap: 8 }}>
                {shown.map((item) => (
                  <QueueRow
                    key={item.id}
                    item={item}
                    onPress={() => router.navigate({ pathname: '/queue', params: { item: item.id, t: String(Date.now()) } })}
                  />
                ))}
                {queue.length > SHOWN ? (
                  <T size={13} color="text2" center>
                    {`+ ${queue.length - SHOWN} more in the QR Queue`}
                  </T>
                ) : null}
              </View>
            )}
          </Card>
        </Enter>
      </View>
    </Screen>
  );
}

/** Pit / Match tiles (website `.action-card`). */
function ActionCard({
  title,
  icon,
  onPress,
  primary,
  small,
}: {
  title: string;
  icon: IconName;
  onPress: () => void;
  primary?: boolean;
  small?: boolean;
}) {
  const { c } = useTheme();
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      scaleTo={0.98}
      style={{
        minHeight: small ? 152 : 168,
        padding: small ? 16 : 20,
        borderRadius: radius.lg,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: primary ? c.borderStrong : c.border,
        justifyContent: 'space-between',
        gap: 20,
        overflow: 'hidden',
      }}
      pressedStyle={{ backgroundColor: c.surface2, borderColor: c.borderStrong }}>
      {({ pressed }) => (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: radius.sm,
                backgroundColor: c.surface2,
                borderWidth: 1,
                borderColor: c.border,
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <Icon name={icon} size={20} color={c.text} />
            </View>
            <View style={{ transform: pressed ? [{ translateX: 2 }, { translateY: -2 }] : [] }}>
              <Icon name="arrowUpRight" size={18} color={pressed ? c.text : c.text3} />
            </View>
          </View>
          <T size={17} w={600} ls={-0.01}>
            {title}
          </T>
        </>
      )}
    </Press>
  );
}
