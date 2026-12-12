/*
 * "Send to laptop": copies the three CSV exports and a backup onto a laptop
 * over Wi-Fi. The laptop runs `python receive.py` from the El ScoutP folder.
 */
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { SectionHead } from '@/features/dashboard/parts';
import { backupText, buildRows, stamp, toCsv } from '@/lib/csv';
import { checkPin, ERROR_TEXT, findLaptops, normalizeAddress, sendFiles, shortAddress, type Found, type Laptop } from '@/lib/laptop';
import { KEYS, readJSON, writeJSON } from '@/lib/storage';
import { clockTime } from '@/lib/time';
import { useStore } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Button } from '@/ui/Buttons';
import { Card } from '@/ui/Card';
import { Input } from '@/ui/Field';
import { Icon } from '@/ui/Icon';
import { Press } from '@/ui/Press';
import { T } from '@/ui/T';
import { useToast } from '@/ui/Toast';
import { radius } from '@/ui/tokens';

export function LaptopCard() {
  const { c } = useTheme();
  const toast = useToast();
  const { records, scoutName } = useStore();

  const [laptop, setLaptop] = useState<Laptop | null>(null);
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState('');
  const [found, setFound] = useState<Found[] | null>(null);
  const [scan, setScan] = useState<number | null>(null); // progress 0–1 while searching
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastSent, setLastSent] = useState<{ at: number; count: number } | null>(null);

  useEffect(() => {
    readJSON<Laptop | null>(KEYS.laptop, null).then((saved) => {
      if (saved?.url && saved.pin) setLaptop(saved);
    });
  }, []);

  const find = async () => {
    setError('');
    setFound(null);
    setScan(0);
    const res = await findLaptops(setScan);
    setScan(null);
    if (res === 'no-network') return setError('This phone isn’t on Wi-Fi. Join the same network as the laptop (or the phone’s hotspot).');
    setFound(res);
    if (res.length === 1) setAddress(shortAddress(res[0].url));
    if (!res.length) setError('No laptop found. Check receive.py is running, or type the address it shows.');
  };

  const connect = async () => {
    setError('');
    const url = normalizeAddress(address);
    if (!url) return setError('Type the laptop address shown by receive.py, like 192.168.1.23');
    if (!/^\d{4,8}$/.test(pin.trim())) return setError('Type the PIN shown by receive.py.');
    setBusy(true);
    const res = await checkPin({ url, pin: pin.trim() });
    setBusy(false);
    if (!res.ok) return setError(ERROR_TEXT[res.error]);
    const next = { url, pin: pin.trim(), name: res.name };
    setLaptop(next);
    setFound(null);
    writeJSON(KEYS.laptop, next);
    toast(`Connected to ${res.name}`, 'ok');
  };

  const forget = () => {
    if (laptop) setAddress(shortAddress(laptop.url));
    setLaptop(null);
    setPin('');
    setError('');
    writeJSON(KEYS.laptop, null);
  };

  const send = async () => {
    if (!laptop) return;
    if (!records.length) return toast('Nothing to send yet. Scan some QR codes first.', 'warn');
    setError('');
    setBusy(true);
    const s = stamp();
    const files = [
      ...(['teams', 'matches', 'pits'] as const).map((kind) => ({ name: `scouting-${kind}-${s}.csv`, text: toCsv(buildRows(kind, records)) })),
      { name: `scouting-backup-${s}.json`, text: backupText(records) },
    ];
    const res = await sendFiles(laptop, files, scoutName || 'phone');
    setBusy(false);
    if (!res.ok) {
      setError(ERROR_TEXT[res.error]);
      return toast('Couldn’t send to the laptop', 'bad');
    }
    setLastSent({ at: Date.now(), count: res.saved.length });
    toast(`Sent ${res.saved.length} files to ${laptop.name ?? 'the laptop'}`, 'ok');
  };

  return (
    <Card>
      <SectionHead title="Send to laptop" note="Over Wi-Fi · CSVs + backup" right={<Icon name="wifi" size={20} color={c.text3} />} />

      {laptop ? (
        <>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              padding: 12,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.surface2,
            }}
            accessible
            accessibilityLabel={`Connected to ${laptop.name ?? 'laptop'} at ${shortAddress(laptop.url)}`}>
            <Icon name="laptop" size={22} color={c.text2} />
            <View style={{ flex: 1, gap: 2 }}>
              <T size={15} w={600} numberOfLines={1}>
                {laptop.name ?? 'Laptop'}
              </T>
              <T size={12} mono color="text3">
                {shortAddress(laptop.url)}
              </T>
            </View>
            <Button label="Change" size="sm" onPress={forget} />
          </View>
          <Button label={busy ? 'Sending…' : 'Send to laptop'} icon="laptop" variant="accent" block disabled={busy} onPress={send} />
          {lastSent ? (
            <T size={12} color="text3">
              Sent {lastSent.count} files at {clockTime(lastSent.at)}. They’re in the “received” folder next to receive.py.
            </T>
          ) : null}
        </>
      ) : (
        <>
          <Button
            label={scan !== null ? `Searching… ${Math.round(scan * 100)}%` : 'Find laptop'}
            icon="search"
            block
            disabled={scan !== null}
            onPress={find}
          />
          {found && found.length > 1 ? (
            <View style={{ gap: 6 }}>
              {found.map((f) => {
                const short = shortAddress(f.url);
                const on = short === address;
                return (
                  <Press
                    key={f.url}
                    onPress={() => setAddress(short)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    accessibilityLabel={`${f.name}, ${short}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      padding: 10,
                      borderRadius: radius.sm,
                      borderWidth: on ? 1.5 : 1,
                      borderColor: on ? c.accent : c.border,
                      backgroundColor: c.surface2,
                    }}>
                    <Icon name="laptop" size={18} color={c.text2} />
                    <T size={14} w={500} style={{ flex: 1 }} numberOfLines={1}>
                      {f.name}
                    </T>
                    <T size={12} mono color="text3">
                      {short}
                    </T>
                  </Press>
                );
              })}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Input
              value={address}
              onChangeText={setAddress}
              placeholder="192.168.1.23"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              accessibilityLabel="Laptop address"
              mono
              style={{ flex: 1, minWidth: 0 }}
            />
            <Input
              value={pin}
              onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 8))}
              placeholder="PIN"
              keyboardType="number-pad"
              accessibilityLabel="PIN shown on the laptop"
              mono
              style={{ width: 96 }}
              onSubmitEditing={connect}
            />
          </View>
          <Button label={busy ? 'Connecting…' : 'Connect'} variant="accent" block disabled={busy} onPress={connect} />
        </>
      )}

      {error ? (
        <T size={13} color={c.warn}>
          {error}
        </T>
      ) : null}
    </Card>
  );
}
