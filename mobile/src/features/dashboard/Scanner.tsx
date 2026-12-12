/*
 * "QR capture": live camera scanning, QR codes from photos, and pasted code
 * text — the website's left-hand capture card.
 */
import { CameraView, scanFromURLAsync, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { buzz, useImport } from '@/features/dashboard/useImport';
import { useStore, type LogStatus } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Button } from '@/ui/Buttons';
import { Card } from '@/ui/Card';
import { Input } from '@/ui/Field';
import { Icon, type IconName } from '@/ui/Icon';
import { Press } from '@/ui/Press';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';
import { useToast } from '@/ui/Toast';

const REPEAT_MS = 4000;

export function ScannerCard() {
  const { c } = useTheme();
  const focused = useIsFocused();
  const toast = useToast();
  const importText = useImport();
  const { addLog } = useStore();
  const [permission, requestPermission] = useCameraPermissions();

  const [on, setOn] = useState(false);
  const [facing, setFacing] = useState<'back' | 'front'>('back');
  const [torch, setTorch] = useState(false);
  const [flash, setFlash] = useState<LogStatus | null>(null);
  const [hint, setHint] = useState<{ text: string; settings?: boolean } | null>(null);
  const [paste, setPaste] = useState('');
  const last = useRef({ text: '', at: 0 });
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(flashTimer.current), []);

  // Ask for the camera as soon as a lead opens the dashboard, so scanning is
  // ready at the event. Scouts never get here, so they're never asked.
  const askedCamera = useRef(false);
  useEffect(() => {
    if (Platform.OS === 'web' || askedCamera.current || !permission) return;
    if (!permission.granted && permission.status === 'undetermined' && permission.canAskAgain) {
      askedCamera.current = true;
      requestPermission().catch(() => {});
    }
  }, [permission, requestPermission]);

  /** Coloured ring round the viewfinder + a buzz (the website flashes + beeps). */
  const feedback = (outcome: LogStatus) => {
    buzz(outcome);
    setFlash(outcome);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setFlash(null), 700);
  };

  const onScanned = ({ data }: BarcodeScanningResult) => {
    const now = Date.now();
    // The same code stays in view for a while; only handle it once every few seconds.
    if (data === last.current.text && now - last.current.at < REPEAT_MS) return;
    last.current = { text: data, at: now };
    feedback(importText(data).outcome);
  };

  const startCamera = async () => {
    setHint(null);
    const p = permission?.granted ? permission : await requestPermission();
    if (!p.granted) {
      setHint(
        p.canAskAgain
          ? { text: 'El ScoutP needs the camera to scan QR codes.' }
          : { text: 'Camera access is turned off for El ScoutP. Turn it on in Settings, or use “Import QR from photo”.', settings: true },
      );
      return;
    }
    setOn(true);
  };

  const stopCamera = () => {
    setOn(false);
    setTorch(false);
  };

  const importPhotos = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 1 });
    if (res.canceled) return;
    for (const asset of res.assets) {
      let found: BarcodeScanningResult[] = [];
      try {
        found = await scanFromURLAsync(asset.uri, ['qr']);
      } catch {
        found = [];
      }
      if (!found.length) {
        addLog('bad', `No QR code found in ${asset.fileName || 'photo'}`);
        toast('No QR code found in that photo. Try closer, flatter, and in focus.', 'bad', 4000);
        feedback('bad');
        continue;
      }
      for (const code of found) feedback(importText(code.data).outcome);
    }
  };

  const importPaste = () => {
    if (!paste.trim()) return toast('Paste the QR code text first', 'warn');
    const res = importText(paste);
    if (res.added || res.updated || res.dupes) setPaste('');
  };

  const ring = flash ? { ok: c.ok, dup: c.warn, bad: c.bad }[flash] : null;
  // Denied with "don't ask again": the only way back is the phone's Settings.
  const blocked = Platform.OS !== 'web' && !!permission && !permission.granted && !permission.canAskAgain;
  const live = on && focused;

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <T size={17} w={600} ls={-0.01} accessibilityRole="header">
          QR capture
        </T>
        <Button
          label={on ? 'Stop camera' : permission?.granted || Platform.OS === 'web' ? 'Start camera' : 'Allow camera'}
          icon="camera"
          size="sm"
          variant={on ? 'default' : 'accent'}
          onPress={on ? stopCamera : startCamera}
        />
      </View>

      <View
        style={{
          width: '100%',
          maxWidth: 420,
          alignSelf: 'center',
          aspectRatio: 1,
          borderRadius: radius.md,
          overflow: 'hidden',
          backgroundColor: live ? '#000000' : c.surface2,
          borderWidth: ring ? 3 : 1,
          borderStyle: live || ring ? 'solid' : 'dashed',
          borderColor: ring ?? c.borderStrong,
        }}>
        {live ? (
          <>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing={facing}
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={onScanned}
              onMountError={(e) => {
                setOn(false);
                setHint({ text: `Couldn't start the camera: ${e.message}` });
              }}
            />
            <ScanFrame color={c.accent} />
            <View style={{ position: 'absolute', right: 10, bottom: 10, flexDirection: 'row', gap: 8 }}>
              <RoundButton icon="flash" label={torch ? 'Turn torch off' : 'Turn torch on'} active={torch} onPress={() => setTorch(!torch)} />
              <RoundButton
                icon="flip"
                label="Switch camera"
                onPress={() => {
                  setTorch(false);
                  setFacing(facing === 'back' ? 'front' : 'back');
                }}
              />
            </View>
          </>
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 }}>
            <Icon name="qr" size={32} color={c.text3} />
            <T size={14} color="text2" center style={{ maxWidth: 260 }}>
              {blocked
                ? 'Camera access is off for El ScoutP. Turn it on in Settings → Permissions → Camera.'
                : 'Start the camera, then hold a scout’s QR code inside the box.'}
            </T>
            {blocked && !hint?.settings ? <Button label="Open Settings" size="sm" onPress={() => Linking.openSettings()} /> : null}
          </View>
        )}
      </View>

      {hint ? (
        <View style={{ gap: 8 }}>
          <T size={13} color={c.warn}>
            {hint.text}
          </T>
          {hint.settings ? <Button label="Open Settings" size="sm" onPress={() => Linking.openSettings()} style={{ alignSelf: 'flex-start' }} /> : null}
        </View>
      ) : null}

      <View style={{ gap: 8 }}>
        <Button label="Import QR from photo" icon="image" block onPress={importPhotos} />
        <Input
          multiline
          value={paste}
          onChangeText={setPaste}
          placeholder="…or paste QR code text here"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          accessibilityLabel="QR code text"
          style={{ minHeight: 76, fontSize: 13 }}
          mono
        />
        <Button label="Import pasted text" block onPress={importPaste} />
      </View>
    </Card>
  );
}

/** Accent corner brackets with the outside dimmed (website `.vf-frame`). */
function ScanFrame({ color }: { color: string }) {
  const corner = { position: 'absolute', width: 28, height: 28, borderColor: color } as const;
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: '16%',
        left: '16%',
        right: '16%',
        bottom: '16%',
        borderRadius: 12,
        boxShadow: '0px 0px 0px 999px rgba(0, 0, 0, 0.35)',
      }}>
      <View style={[corner, { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 12 }]} />
      <View style={[corner, { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 12 }]} />
      <View style={[corner, { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 12 }]} />
      <View style={[corner, { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 12 }]} />
    </View>
  );
}

function RoundButton({ icon, label, onPress, active }: { icon: IconName; label: string; onPress: () => void; active?: boolean }) {
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      hitSlop={6}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: active ? '#ffffff' : 'rgba(0, 0, 0, 0.5)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.35)',
      }}>
      <Icon name={icon} size={18} color={active ? '#000000' : '#ffffff'} strokeWidth={2} />
    </Press>
  );
}
