/*
 * Match Scouting — the website's match.html. Saving puts the sheet in the QR
 * Queue and moves the Match # on by one for the next sheet.
 *
 * Opened as /match?edit=<id>, it loads that queued sheet for editing instead;
 * whatever the scout had typed is put back afterwards.
 */
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, type ScrollViewInstance } from 'react-native';

import { MATCH_FIELDS } from '@/config/game';
import { EditBanner } from '@/features/forms/EditBanner';
import { digitsOnly } from '@/features/forms/formData';
import { useSubmitFlow } from '@/features/forms/useSubmitFlow';
import { makeId, normalizeRecord, nowSeconds, shortTitle, type RecordData, type ScoutRecord } from '@/lib/records';
import { useStore } from '@/state/store';
import { useTheme } from '@/state/theme';
import { SubmitButton } from '@/ui/Buttons';
import { Card } from '@/ui/Card';
import { ChoiceGroup, Grid, MultiGroup, OptionButton, RatingGroup, Stepper } from '@/ui/Choice';
import { Enter } from '@/ui/Enter';
import { FieldBlock, FieldLabel, Input } from '@/ui/Field';
import { Icon } from '@/ui/Icon';
import { Press } from '@/ui/Press';
import { Hero, Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

type Alliance = 'B' | 'R';

const AUTO_ACTIONS = [
  { value: 'aLeave', label: 'Left zone' },
  { value: 'aPark', label: 'Parked' },
  { value: 'aTag', label: 'AprilTag' },
];
const PARK_OPTIONS = ['None', 'Partial', 'Full', 'Double'].map((v) => ({ value: v, label: v }));

const COUNTS = ['aHive', 'aTips', 'nAtt', 'nSucc', 'pAtt', 'pSucc', 'tFG', 'tTips', 'pen'] as const;
type CountKey = (typeof COUNTS)[number];
const zeroCounts = () => Object.fromEntries(COUNTS.map((k) => [k, 0])) as Record<CountKey, number>;

/** Everything on the form, in one object so a queued sheet can be loaded into it. */
type Draft = {
  match: number;
  team: string;
  /** null = use the name saved on Setup (the website pre-fills it the same way) */
  scout: string | null;
  alliance: Alliance;
  autoActions: string[];
  counts: Record<CountKey, number>;
  park?: string;
  driver?: number;
  defense: boolean;
  disabled: boolean;
  notes: string;
};

const blankDraft = (match: number): Draft => ({
  match,
  team: '',
  scout: null,
  alliance: 'B',
  autoActions: [],
  counts: zeroCounts(),
  park: undefined,
  driver: undefined,
  defense: false,
  disabled: false,
  notes: '',
});

function draftFromRecord(r: ScoutRecord): Draft {
  const counts = zeroCounts();
  for (const k of COUNTS) {
    const v = r.data[k];
    if (typeof v === 'number') counts[k] = v;
  }
  return {
    match: r.match ?? 1,
    team: String(r.team),
    scout: r.scout,
    alliance: r.alliance === 'R' ? 'R' : 'B',
    autoActions: AUTO_ACTIONS.filter((a) => r.data[a.value] === true).map((a) => a.value),
    counts,
    park: typeof r.data.park === 'string' ? r.data.park : undefined,
    driver: typeof r.data.drv === 'number' ? r.data.drv : undefined,
    defense: r.data.def === true,
    disabled: r.data.brk === true,
    notes: r.notes,
  };
}

const accuracy = (att: number, succ: number) => (att > 0 ? Math.min(100, Math.round((succ / att) * 100)) : 0);

export default function MatchScreen() {
  const router = useRouter();
  const { scoutName, addToQueue, updateQueued, queue, nextMatch, setNextMatch } = useStore();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const flow = useSubmitFlow();
  const params = useLocalSearchParams<{ edit?: string; t?: string }>();

  const [form, setForm] = useState<Draft>(() => blankDraft(nextMatch));
  const { match, team, scout, alliance, autoActions, counts, park, driver, defense, disabled, notes } = form;
  const set =
    <K extends keyof Draft>(key: K) =>
    (v: Draft[K]) =>
      setForm((f) => ({ ...f, [key]: v }));
  // Successful can never be higher than attempted: raising "successful" past it
  // raises "attempted" too, and lowering "attempted" below it lowers "successful".
  const PAIRS: Partial<Record<CountKey, { att: CountKey; succ: CountKey }>> = {
    nAtt: { att: 'nAtt', succ: 'nSucc' },
    nSucc: { att: 'nAtt', succ: 'nSucc' },
    pAtt: { att: 'pAtt', succ: 'pSucc' },
    pSucc: { att: 'pAtt', succ: 'pSucc' },
  };
  const setCount = (key: CountKey) => (v: number) =>
    setForm((f) => {
      const counts = { ...f.counts, [key]: v };
      const pair = PAIRS[key];
      if (pair) {
        if (key === pair.succ && counts[pair.att] < v) counts[pair.att] = v;
        if (key === pair.att && counts[pair.succ] > v) counts[pair.succ] = v;
      }
      return { ...f, counts };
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
    const item = queue.find((q) => q.id === params.edit && q.record.kind === 'match');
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
    setForm(stash ?? blankDraft(nextMatch));
    setStash(null);
    flow.reset();
  };

  const resetForm = (next: number) => {
    setForm(blankDraft(next));
    flow.reset();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const save = () => {
    if (flow.state !== 'idle') return;
    const teamNumber = parseInt(team, 10);
    if (!teamNumber) return flow.fail('Enter a team number first');
    const data: RecordData = { ...counts, def: defense, brk: disabled };
    for (const a of AUTO_ACTIONS) data[a.value] = autoActions.includes(a.value);
    if (park) data.park = park;
    if (driver) data.drv = driver;
    let record: ScoutRecord;
    try {
      record = normalizeRecord({
        id: editing?.id ?? makeId(),
        kind: 'match',
        team: teamNumber,
        match,
        alliance,
        scout: (scout ?? scoutName).trim(),
        event: editing?.event ?? '',
        ts: editing?.ts ?? nowSeconds(),
        notes: notes.trim(),
        data,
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
    // Next sheet starts on the following match (saving match 2 → next sheet says 3).
    const next = (record.match ?? match) + 1;
    setNextMatch(next);
    flow.run({
      saving: 'Preparing match sheet',
      saved: 'Added to the QR Queue · Returning to Setup',
      onDone: () => {
        router.navigate('/');
        resetForm(next);
      },
    });
  };

  const counter = (key: CountKey, label: string, small?: boolean) => (
    <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
      {small ? (
        <T size={12} color="text3">
          {label}
        </T>
      ) : (
        <FieldLabel label={label} />
      )}
      <Stepper label={label} value={counts[key]} onChange={setCount(key)} compact />
    </View>
  );

  const accuracyBlock = (name: string, att: CountKey, succ: CountKey, divider: boolean) => (
    <Divided divider={divider}>
      <FieldBlock label={name} badge={`${accuracy(counts[att], counts[succ])}% acc`} badgeMono>
        <Row>
          {counter(att, 'Attempted', true)}
          {counter(succ, 'Successful', true)}
        </Row>
      </FieldBlock>
    </Divided>
  );

  return (
    <Screen scrollRef={scrollRef}>
      <Enter i={1}>
        <Hero title={editing ? 'Edit Match Sheet' : 'Match Scouting'} />
      </Enter>

      <View style={{ gap: 12 }}>
        {editing ? (
          <Enter i={2}>
            <EditBanner title={shortTitle(editing)} onCancel={endEdit} />
          </Enter>
        ) : null}

        {/* 1. Match setup */}
        <Enter i={2}>
          <Card gap={16}>
            <SectionTitle title="Match setup" />
            <Row>
              <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                <FieldLabel label="Match #" />
                <Stepper label="Match number" value={match} onChange={set('match')} min={1} fill />
              </View>
              <FieldBlock label="Team #" style={{ flex: 1, minWidth: 0 }}>
                <Input
                  mono
                  value={team}
                  onChangeText={(t) => set('team')(digitsOnly(t, 5))}
                  placeholder="e.g. 32205"
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={5}
                  autoComplete="off"
                  accessibilityLabel="Team number"
                />
              </FieldBlock>
            </Row>
            <FieldBlock label="Scout name">
              <Input
                value={scout ?? scoutName}
                onChangeText={set('scout')}
                placeholder="Your name"
                autoComplete="name"
                autoCapitalize="words"
                accessibilityLabel="Scout name"
              />
            </FieldBlock>
            <FieldBlock label="Alliance">
              <View accessibilityRole="radiogroup" accessibilityLabel="Alliance">
                <Grid columns={2}>
                  <OptionButton label="Blue Alliance" tint="#2563eb" selected={alliance === 'B'} onPress={() => set('alliance')('B')} />
                  <OptionButton label="Red Alliance" tint="#dc2626" selected={alliance === 'R'} onPress={() => set('alliance')('R')} />
                </Grid>
              </View>
            </FieldBlock>
          </Card>
        </Enter>

        {/* 2. Autonomous period */}
        <Enter i={3}>
          <Card gap={16}>
            <SectionTitle title="Autonomous period" />
            <MultiGroup label="Autonomous actions" options={AUTO_ACTIONS} values={autoActions} onChange={set('autoActions')} columns={3} />
            <Row>
              {counter('aHive', 'Auto hive scored')}
              {counter('aTips', 'Auto tips')}
            </Row>
          </Card>
        </Enter>

        {/* 3. Teleop scoring */}
        <Enter i={4}>
          <Card gap={16}>
            <SectionTitle title="Teleop scoring" />
            {accuracyBlock('Nectar', 'nAtt', 'nSucc', false)}
            {accuracyBlock('Pollen', 'pAtt', 'pSucc', true)}
            <Divided divider>
              <Row>
                {counter('tFG', 'Flower & Garden')}
                {counter('tTips', 'Teleop tips')}
              </Row>
            </Divided>
          </Card>
        </Enter>

        {/* 4. Endgame & status */}
        <Enter i={5}>
          <Card gap={16}>
            <SectionTitle title="Endgame & status" />
            <FieldBlock label="Endgame park">
              <ChoiceGroup label="Endgame park" options={PARK_OPTIONS} value={park} onChange={set('park')} columns={2} />
            </FieldBlock>
            <FieldBlock label="Driver skill" badge="1–5" badgeMono>
              <RatingGroup label="Driver skill" max={5} value={driver} onChange={set('driver')} />
            </FieldBlock>
            <Row>
              {counter('pen', 'Penalties')}
              <View style={{ flex: 1 }} />
            </Row>
            <ToggleRow title="Played defense" sub="Robot actively blocked opponents" value={defense} onChange={set('defense')} />
            <ToggleRow
              title="Robot disabled / no-show"
              sub="Lost power, tipped, or didn't show up"
              value={disabled}
              onChange={set('disabled')}
            />
          </Card>
        </Enter>

        {/* 5. Match notes */}
        <Enter i={6}>
          <Card gap={16}>
            <FieldBlock label="Match notes">
              <Input
                multiline
                value={notes}
                onChangeText={set('notes')}
                placeholder="Intake speed, defense quality, notable plays..."
                accessibilityLabel="Match notes"
                maxLength={1000}
              />
            </FieldBlock>
          </Card>
        </Enter>

        <Enter i={7}>
          <SubmitButton label={editing ? 'Save Changes' : 'Save Match Sheet'} state={flow.state} status={flow.status} onPress={save} />
        </Enter>
      </View>
    </Screen>
  );
}

// Keeps MATCH_FIELDS and this screen in step: every field key used here must exist in the config.
if (__DEV__) {
  const used = [...COUNTS, ...AUTO_ACTIONS.map((a) => a.value), 'park', 'drv', 'def', 'brk'];
  const known = new Set(MATCH_FIELDS.map((f) => f.key));
  const missing = used.filter((k) => !known.has(k));
  if (missing.length) console.warn(`match.tsx uses fields missing from src/config/game.ts: ${missing.join(', ')}`);
}

/** Card heading (website `.section-title`). */
function SectionTitle({ title }: { title: string }) {
  return (
    <T size={15} w={600} accessibilityRole="header">
      {title}
    </T>
  );
}

/** Two equal columns, 12 apart (website `.field-row-2`). */
function Row({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: 'row', gap: 12 }}>{children}</View>;
}

/** Hairline above a block (website `.field-divider`). */
function Divided({ divider, children }: { divider: boolean; children: ReactNode }) {
  const { c } = useTheme();
  if (!divider) return <>{children}</>;
  return <View style={{ borderTopWidth: 1, borderTopColor: c.border, paddingTop: 14 }}>{children}</View>;
}

/** Full-width yes/no row with a check box (website `.toggle-row`). */
function ToggleRow({
  title,
  sub,
  value,
  onChange,
}: {
  title: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  const { c } = useTheme();
  return (
    <Press
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onChange(!value);
      }}
      accessibilityRole="checkbox"
      accessibilityLabel={title}
      accessibilityHint={sub}
      accessibilityState={{ checked: value }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        paddingHorizontal: 16,
        paddingVertical: 14,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: value ? c.text : c.borderStrong,
        backgroundColor: c.surface2,
      }}
      pressedStyle={{ backgroundColor: c.surfaceHover }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T size={14} w={600}>
          {title}
        </T>
        <T size={12} color="text2">
          {sub}
        </T>
      </View>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 1.5,
          borderColor: value ? c.text : c.borderStrong,
          backgroundColor: value ? c.text : c.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        {value ? <Icon name="check" size={14} color={c.bg} strokeWidth={2.5} /> : null}
      </View>
    </Press>
  );
}
