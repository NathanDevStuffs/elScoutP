/*
 * Pit Scouting — the website's pit.html. Saving puts the sheet in the QR Queue.
 * Opened as /pit?edit=<id>, it loads that queued sheet for editing instead.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { View, type ScrollViewInstance } from 'react-native';

import { PIT_FIELDS, type Field } from '@/config/game';
import { EditBanner } from '@/features/forms/EditBanner';
import { FieldControl } from '@/features/forms/FieldControl';
import { buildData, digitsOnly, initialData, isEnabled } from '@/features/forms/formData';
import { useSubmitFlow } from '@/features/forms/useSubmitFlow';
import { makeId, normalizeRecord, nowSeconds, optionsOf, shortTitle, type FieldValue, type RecordData, type ScoutRecord } from '@/lib/records';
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

type Draft = {
  team: string;
  /** null = use the name saved on Setup (the website pre-fills it the same way) */
  scout: string | null;
  data: RecordData;
  /** What was typed in an "Other" box, by field key. */
  other: Record<string, string>;
  notes: string;
};

const blankDraft = (): Draft => ({ team: '', scout: null, data: initialData(PIT_FIELDS), other: {}, notes: '' });

/** A saved sheet back into form state. A typed "Other" answer goes back into its text box. */
function draftFromRecord(r: ScoutRecord): Draft {
  const data: RecordData = {};
  const other: Record<string, string> = {};
  for (const f of PIT_FIELDS) {
    const v = r.data[f.key];
    if (v === undefined) continue;
    if (f.type === 'choice' && f.otherOption && typeof v === 'string' && !optionsOf(f).some((o) => o.value === v)) {
      data[f.key] = f.otherOption;
      other[f.key] = v;
    } else data[f.key] = v;
  }
  // A switched-off yes/no that was left out of the sheet goes back to its default.
  for (const [k, v] of Object.entries(initialData(PIT_FIELDS))) if (data[k] === undefined) data[k] = v;
  return { team: String(r.team), scout: r.scout, data, other, notes: r.notes };
}

export default function PitScreen() {
  const router = useRouter();
  const { scoutName, addToQueue, updateQueued, queue } = useStore();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const flow = useSubmitFlow();
  const params = useLocalSearchParams<{ edit?: string; t?: string }>();

  const [form, setForm] = useState<Draft>(blankDraft);
  const { team, scout, data, other, notes } = form;
  const setTeam = (v: string) => setForm((f) => ({ ...f, team: v }));
  const setScout = (v: string) => setForm((f) => ({ ...f, scout: v }));
  const setNotes = (v: string) => setForm((f) => ({ ...f, notes: v }));
  const setOther = (key: string, t: string) => setForm((f) => ({ ...f, other: { ...f.other, [key]: t } }));

  const setValue = (key: string, v: FieldValue | undefined) =>
    setForm((f) => {
      const next = { ...f.data };
      if (v === undefined) delete next[key];
      else next[key] = v;
      return { ...f, data: next };
    });

  // Editing a queued sheet: the sheet being edited, and the scout's own draft to put back after.
  const [editing, setEditing] = useState<ScoutRecord | null>(null);
  const [stash, setStash] = useState<Draft | null>(null);

  // A new ?edit=<id>&t=… (from the QR Queue's Edit button) loads that sheet.
  // Done while rendering, the way React suggests for state that follows props.
  const editKey = params.edit ? `${params.edit}:${params.t ?? ''}` : '';
  const [seenKey, setSeenKey] = useState('');
  if (editKey && editKey !== seenKey) {
    setSeenKey(editKey);
    const item = queue.find((q) => q.id === params.edit && q.record.kind === 'pit');
    if (item) {
      if (!editing) setStash(form);
      setEditing(item.record);
      setForm(draftFromRecord(item.record));
      flow.reset();
    }
  }

  // Start at the top whenever edit mode starts or ends.
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [editing]);

  /** Leave edit mode and put back what the scout had before. */
  const endEdit = () => {
    setEditing(null);
    setForm(stash ?? blankDraft());
    setStash(null);
    flow.reset();
  };

  const resetForm = () => {
    setForm(blankDraft());
    flow.reset();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const save = () => {
    if (flow.state !== 'idle') return;
    const teamNumber = parseInt(team, 10);
    if (!teamNumber) return flow.fail('Enter a team number first');
    let record: ScoutRecord;
    try {
      record = normalizeRecord({
        id: editing?.id ?? makeId(),
        kind: 'pit',
        team: teamNumber,
        scout: (scout ?? scoutName).trim(),
        event: editing?.event ?? '',
        ts: editing?.ts ?? nowSeconds(),
        notes: notes.trim(),
        data: buildData(PIT_FIELDS, data, other),
      });
    } catch (e) {
      return flow.fail(e instanceof Error ? e.message : 'Could not save this sheet');
    }

    if (editing) {
      if (!updateQueued(record)) return flow.fail('That sheet is no longer in the QR Queue');
      flow.run({
        saving: 'Saving changes',
        saved: 'Sheet updated · Back to the QR Queue',
        onDone: () => {
          router.navigate({ pathname: '/queue', params: { item: record.id, t: String(Date.now()) } });
          endEdit();
        },
      });
      return;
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
        onOtherText={(t) => setOther(key, t)}
        disabled={!isEnabled(f, data)}
      />
    );
  };

  const nameField = byKey(NAME_KEY);

  return (
    <Screen scrollRef={scrollRef}>
      <Enter i={1}>
        <Hero title={editing ? 'Edit Pit Sheet' : 'Pit Scouting'} />
      </Enter>

      <View style={{ gap: 12 }}>
        {editing ? (
          <Enter i={2}>
            <EditBanner title={shortTitle(editing)} onCancel={endEdit} />
          </Enter>
        ) : null}

        {/* 1. Identity & drivetrain */}
        <Enter i={2}>
          <Card gap={16}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <FieldBlock label="Team #" style={{ flex: 1, minWidth: 0 }}>
                <Input
                  mono
                  value={team}
                  onChangeText={(t) => setTeam(digitsOnly(t, 5))}
                  placeholder="32343"
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={5}
                  autoComplete="off"
                  accessibilityLabel="Team number"
                />
              </FieldBlock>
              {nameField ? (
                <FieldBlock label={nameField.label} style={{ flex: 1, minWidth: 0 }}>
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
                placeholder="e.g. Nathan Tran"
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
          <SubmitButton label={editing ? 'Save Changes' : 'Save Pit Sheet'} state={flow.state} status={flow.status} onPress={save} />
        </Enter>
      </View>
    </Screen>
  );
}
