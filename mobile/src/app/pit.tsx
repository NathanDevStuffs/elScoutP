/* Pit Scouting — the website's pit.html. Saving puts the sheet in the QR Queue. */
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View, type ScrollViewInstance } from 'react-native';

import { PIT_FIELDS, type Field } from '@/config/game';
import { FieldControl } from '@/features/forms/FieldControl';
import { buildData, digitsOnly, initialData, isEnabled } from '@/features/forms/formData';
import { useSubmitFlow } from '@/features/forms/useSubmitFlow';
import { makeId, normalizeRecord, nowSeconds, type FieldValue, type RecordData } from '@/lib/records';
import { useStore } from '@/state/store';
import { SubmitButton } from '@/ui/Buttons';
import { Card } from '@/ui/Card';
import { Enter } from '@/ui/Enter';
import { FieldBlock, Input } from '@/ui/Field';
import { Hero, Screen } from '@/ui/Screen';

/*
 * Which fields go on which card, in the same order as pit.html. A field added
 * to src/config/game.ts but not listed here still appears, on the last card.
 */
const NAME_KEY = 'name';
const CARD_1 = ['drive'];
const CARDS = [
  ['intake', 'hive', 'fg', 'pollen'],
  ['auto', 'autoCaps', 'strat', 'park'],
  ['rel'],
];
const listed = new Set([NAME_KEY, ...CARD_1, ...CARDS.flat()]);
CARDS[CARDS.length - 1].push(...PIT_FIELDS.filter((f) => !listed.has(f.key)).map((f) => f.key));

const byKey = (key: string): Field | undefined => PIT_FIELDS.find((f) => f.key === key);

export default function PitScreen() {
  const router = useRouter();
  const { scoutName, addToQueue } = useStore();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const flow = useSubmitFlow();

  const [team, setTeam] = useState('');
  // null = use the name saved on Setup (the website pre-fills it the same way)
  const [scout, setScout] = useState<string | null>(null);
  const [data, setData] = useState<RecordData>(() => initialData(PIT_FIELDS));
  const [other, setOther] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');

  const setValue = (key: string, v: FieldValue | undefined) =>
    setData((prev) => {
      const next = { ...prev };
      if (v === undefined) delete next[key];
      else next[key] = v;
      return next;
    });

  const resetForm = () => {
    setTeam('');
    setScout(null);
    setData(initialData(PIT_FIELDS));
    setOther({});
    setNotes('');
    flow.reset();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const save = () => {
    const teamNumber = parseInt(team, 10);
    if (!teamNumber) return flow.fail('Enter a team number first');
    let record;
    try {
      record = normalizeRecord({
        id: makeId(),
        kind: 'pit',
        team: teamNumber,
        scout: (scout ?? scoutName).trim(),
        ts: nowSeconds(),
        notes: notes.trim(),
        data: buildData(PIT_FIELDS, data, other),
      });
    } catch (e) {
      return flow.fail(e instanceof Error ? e.message : 'Could not save this sheet');
    }
    addToQueue(record);
    flow.run({
      saving: 'Preparing pit sheet',
      saved: 'Added to the QR Queue · Returning to Setup',
      onDone: () => {
        router.navigate('/');
        resetForm();
      },
    });
  };

  const control = (key: string) => {
    const f = byKey(key);
    if (!f) return null;
    return (
      <FieldControl
        key={key}
        field={f}
        value={data[key]}
        onChange={(v) => setValue(key, v)}
        otherText={other[key]}
        onOtherText={(t) => setOther((o) => ({ ...o, [key]: t }))}
        disabled={!isEnabled(f, data)}
      />
    );
  };

  const nameField = byKey(NAME_KEY);

  return (
    <Screen scrollRef={scrollRef}>
      <Enter i={1}>
        <Hero title="Pit Scouting" />
      </Enter>

      <View style={{ gap: 12 }}>
        {/* 1. Identity & drivetrain */}
        <Enter i={2}>
          <Card gap={16}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <FieldBlock label="Team #" style={{ flex: nameField ? 0.42 : 1 }}>
                <Input
                  mono
                  value={team}
                  onChangeText={(t) => setTeam(digitsOnly(t, 5))}
                  placeholder="32205"
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={5}
                  autoComplete="off"
                  accessibilityLabel="Team number"
                />
              </FieldBlock>
              {nameField ? (
                <FieldBlock label={nameField.label} style={{ flex: 0.58 }}>
                  <Input
                    value={typeof data[NAME_KEY] === 'string' ? (data[NAME_KEY] as string) : ''}
                    onChangeText={(t) => setValue(NAME_KEY, t)}
                    placeholder={nameField.type === 'text' ? nameField.placeholder : undefined}
                    autoComplete="off"
                    accessibilityLabel={nameField.label}
                  />
                </FieldBlock>
              ) : null}
            </View>
            <FieldBlock label="Scout Name">
              <Input
                value={scout ?? scoutName}
                onChangeText={setScout}
                placeholder="e.g. John Doe"
                autoComplete="name"
                autoCapitalize="words"
                accessibilityLabel="Scout name"
              />
            </FieldBlock>
            {CARD_1.map(control)}
          </Card>
        </Enter>

        {CARDS.map((keys, i) => (
          <Enter key={i} i={3 + i}>
            <Card gap={16}>
              {keys.map(control)}
              {i === CARDS.length - 1 ? (
                <FieldBlock label="Pit Notes">
                  <Input
                    multiline
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="Build quality, battery swaps, wiring, driver confidence..."
                    accessibilityLabel="Pit notes"
                    maxLength={1000}
                  />
                </FieldBlock>
              ) : null}
            </Card>
          </Enter>
        ))}

        <Enter i={3 + CARDS.length}>
          <SubmitButton label="Save Pit Sheet" state={flow.state} status={flow.status} onPress={save} />
        </Enter>
      </View>
    </Screen>
  );
}
