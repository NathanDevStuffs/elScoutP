/* Match Scouting — the website's match.html. Saving puts the sheet in the QR Queue. */
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { View, type ScrollViewInstance } from 'react-native';

import { MATCH_FIELDS } from '@/config/game';
import { digitsOnly } from '@/features/forms/formData';
import { useSubmitFlow } from '@/features/forms/useSubmitFlow';
import { makeId, normalizeRecord, nowSeconds, type RecordData } from '@/lib/records';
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

const accuracy = (att: number, succ: number) => (att > 0 ? Math.min(100, Math.round((succ / att) * 100)) : 0);

export default function MatchScreen() {
  const router = useRouter();
  const { scoutName, addToQueue } = useStore();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const flow = useSubmitFlow();

  const [match, setMatch] = useState(1);
  const [team, setTeam] = useState('');
  // null = use the name saved on Setup (the website pre-fills it the same way)
  const [scout, setScout] = useState<string | null>(null);
  const [alliance, setAlliance] = useState<Alliance>('B');
  const [autoActions, setAutoActions] = useState<string[]>([]);
  const [counts, setCounts] = useState(zeroCounts);
  const [park, setPark] = useState<string | undefined>();
  const [driver, setDriver] = useState<number | undefined>();
  const [defense, setDefense] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [notes, setNotes] = useState('');

  const setCount = (key: CountKey) => (v: number) => setCounts((prev) => ({ ...prev, [key]: v }));

  const resetForm = () => {
    setMatch((m) => m + 1);
    setTeam('');
    setScout(null);
    setAutoActions([]);
    setCounts(zeroCounts());
    setPark(undefined);
    setDriver(undefined);
    setDefense(false);
    setDisabled(false);
    setNotes('');
    flow.reset();
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const save = () => {
    const teamNumber = parseInt(team, 10);
    if (!teamNumber) return flow.fail('Enter a team number first');
    const data: RecordData = { ...counts, def: defense, brk: disabled };
    for (const a of AUTO_ACTIONS) data[a.value] = autoActions.includes(a.value);
    if (park) data.park = park;
    if (driver) data.drv = driver;
    let record;
    try {
      record = normalizeRecord({
        id: makeId(),
        kind: 'match',
        team: teamNumber,
        match,
        alliance,
        scout: (scout ?? scoutName).trim(),
        ts: nowSeconds(),
        notes: notes.trim(),
        data,
      });
    } catch (e) {
      return flow.fail(e instanceof Error ? e.message : 'Could not save this sheet');
    }
    addToQueue(record);
    flow.run({
      saving: 'Preparing match sheet',
      saved: 'Added to the QR Queue · Returning to Setup',
      onDone: () => {
        router.navigate('/');
        resetForm();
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
        <Hero title="Match Scouting" />
      </Enter>

      <View style={{ gap: 12 }}>
        {/* 1. Match setup */}
        <Enter i={2}>
          <Card gap={16}>
            <SectionTitle title="Match setup" />
            <Row>
              <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
                <FieldLabel label="Match #" />
                <Stepper label="Match number" value={match} onChange={setMatch} min={1} fill />
              </View>
              <FieldBlock label="Team #" style={{ flex: 1, minWidth: 0 }}>
                <Input
                  mono
                  value={team}
                  onChangeText={(t) => setTeam(digitsOnly(t, 5))}
                  placeholder="e.g. 12805"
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
                onChangeText={setScout}
                placeholder="Your name"
                autoComplete="name"
                autoCapitalize="words"
                accessibilityLabel="Scout name"
              />
            </FieldBlock>
            <FieldBlock label="Alliance">
              <View accessibilityRole="radiogroup" accessibilityLabel="Alliance">
                <Grid columns={2}>
                  <OptionButton label="Blue Alliance" tint="#2563eb" selected={alliance === 'B'} onPress={() => setAlliance('B')} />
                  <OptionButton label="Red Alliance" tint="#dc2626" selected={alliance === 'R'} onPress={() => setAlliance('R')} />
                </Grid>
              </View>
            </FieldBlock>
          </Card>
        </Enter>

        {/* 2. Autonomous period */}
        <Enter i={3}>
          <Card gap={16}>
            <SectionTitle title="Autonomous period" />
            <MultiGroup label="Autonomous actions" options={AUTO_ACTIONS} values={autoActions} onChange={setAutoActions} columns={3} />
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
              <ChoiceGroup label="Endgame park" options={PARK_OPTIONS} value={park} onChange={setPark} columns={2} />
            </FieldBlock>
            <FieldBlock label="Driver skill" badge="1–5" badgeMono>
              <RatingGroup label="Driver skill" max={5} value={driver} onChange={setDriver} />
            </FieldBlock>
            <Row>
              {counter('pen', 'Penalties')}
              <View style={{ flex: 1 }} />
            </Row>
            <ToggleRow title="Played defense" sub="Robot actively blocked opponents" value={defense} onChange={setDefense} />
            <ToggleRow
              title="Robot disabled / no-show"
              sub="Lost power, tipped, or didn't show up"
              value={disabled}
              onChange={setDisabled}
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
                onChangeText={setNotes}
                placeholder="Intake speed, defense quality, notable plays..."
                accessibilityLabel="Match notes"
                maxLength={1000}
              />
            </FieldBlock>
          </Card>
        </Enter>

        <Enter i={7}>
          <SubmitButton label="Save Match Sheet" state={flow.state} status={flow.status} onPress={save} />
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
