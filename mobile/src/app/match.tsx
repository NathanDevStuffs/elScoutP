/*
 * Match Scouting. The website's match.html is still an empty page, so this
 * form is built from the match fields in src/config/game.ts: one card per
 * phase (Auto / TeleOp / Endgame), then the robot & driver questions.
 */
import { useRef, useState } from 'react';
import { View, type ScrollViewInstance } from 'react-native';

import { MATCH_FIELDS, PHASES } from '@/config/game';
import { FieldControl, plural } from '@/features/forms/FieldControl';
import { buildData, digitsOnly, initialData, isEnabled } from '@/features/forms/formData';
import { useSubmitFlow } from '@/features/forms/useSubmitFlow';
import { makeId, matchPoints, normalizeRecord, nowSeconds, type FieldValue, type RecordData } from '@/lib/records';
import { useStore } from '@/state/store';
import { useTheme } from '@/state/theme';
import { SubmitButton } from '@/ui/Buttons';
import { Card } from '@/ui/Card';
import { Grid, OptionButton } from '@/ui/Choice';
import { Enter } from '@/ui/Enter';
import { FieldBlock, Input } from '@/ui/Field';
import { Hero, Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

type Alliance = 'R' | 'B' | '';

const OTHER_FIELDS = MATCH_FIELDS.filter((f) => !f.phase);
const fresh = () => initialData(MATCH_FIELDS, false);

export default function MatchScreen() {
  const { c } = useTheme();
  const { scoutName, addToQueue } = useStore();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const flow = useSubmitFlow();

  const [match, setMatch] = useState('');
  const [team, setTeam] = useState('');
  const [alliance, setAlliance] = useState<Alliance>('');
  const [scout, setScout] = useState<string | null>(null);
  const [data, setData] = useState<RecordData>(fresh);
  const [notes, setNotes] = useState('');

  const pts = matchPoints({ data });

  const setValue = (key: string, v: FieldValue | undefined) =>
    setData((prev) => {
      const next = { ...prev };
      if (v === undefined) delete next[key];
      else next[key] = v;
      return next;
    });

  /** Ready for the next match: same scout and alliance, match number + 1. */
  const nextMatch = () => {
    const n = parseInt(match, 10);
    setMatch(n ? String(n + 1) : '');
    setTeam('');
    setData(fresh());
    setNotes('');
    flow.reset();
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  };

  const save = () => {
    const matchNumber = parseInt(match, 10);
    const teamNumber = parseInt(team, 10);
    if (!matchNumber) return flow.fail('Enter the match number first');
    if (!teamNumber) return flow.fail('Enter a team number first');
    let record;
    try {
      record = normalizeRecord({
        id: makeId(),
        kind: 'match',
        team: teamNumber,
        match: matchNumber,
        alliance,
        scout: (scout ?? scoutName).trim(),
        ts: nowSeconds(),
        notes: notes.trim(),
        data: buildData(MATCH_FIELDS, data, {}),
      });
    } catch (e) {
      return flow.fail(e instanceof Error ? e.message : 'Could not save this sheet');
    }
    addToQueue(record);
    flow.run({
      saving: 'Preparing match sheet',
      saved: `Match ${matchNumber} · Team ${teamNumber} added to the QR Queue`,
      savedMs: 1300,
      onDone: nextMatch,
    });
  };

  const control = (key: string) => {
    const f = MATCH_FIELDS.find((x) => x.key === key);
    if (!f) return null;
    return (
      <FieldControl
        key={f.key}
        field={f}
        value={data[f.key]}
        onChange={(v) => setValue(f.key, v)}
        disabled={!isEnabled(f, data)}
        showPoints
      />
    );
  };

  return (
    <Screen scrollRef={scrollRef}>
      <Enter i={1}>
        <Hero title="Match Scouting" sub="Track one robot per match, then save it to the QR Queue" />
      </Enter>

      <View style={{ gap: 12 }}>
        <Enter i={2}>
          <Card gap={16}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <FieldBlock label="Match #" style={{ flex: 1 }}>
                <Input
                  mono
                  value={match}
                  onChangeText={(t) => setMatch(digitsOnly(t, 3))}
                  placeholder="12"
                  keyboardType="number-pad"
                  inputMode="numeric"
                  maxLength={3}
                  autoComplete="off"
                  accessibilityLabel="Match number"
                />
              </FieldBlock>
              <FieldBlock label="Team #" style={{ flex: 1 }}>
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
            </View>
            <FieldBlock label="Alliance">
              <View accessibilityRole="radiogroup" accessibilityLabel="Alliance">
                <Grid columns={2}>
                  <OptionButton
                    label="Red"
                    tint={c.red}
                    selected={alliance === 'R'}
                    onPress={() => setAlliance(alliance === 'R' ? '' : 'R')}
                  />
                  <OptionButton
                    label="Blue"
                    tint={c.blue}
                    selected={alliance === 'B'}
                    onPress={() => setAlliance(alliance === 'B' ? '' : 'B')}
                  />
                </Grid>
              </View>
            </FieldBlock>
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
          </Card>
        </Enter>

        {PHASES.map((p, i) => {
          const keys = MATCH_FIELDS.filter((f) => f.phase === p.key).map((f) => f.key);
          if (!keys.length) return null;
          return (
            <Enter key={p.key} i={3 + i}>
              <Card gap={16}>
                <CardHead title={p.label} right={plural(pts[p.key], 'pt')} />
                {keys.map(control)}
              </Card>
            </Enter>
          );
        })}

        <Enter i={3 + PHASES.length}>
          <Card gap={16}>
            {OTHER_FIELDS.length ? <CardHead title="Robot & driver" /> : null}
            {OTHER_FIELDS.map((f) => control(f.key))}
            <FieldBlock label="Match Notes">
              <Input
                multiline
                value={notes}
                onChangeText={setNotes}
                placeholder="Defense, penalties, breakdowns, anything the numbers miss..."
                accessibilityLabel="Match notes"
                maxLength={1000}
              />
            </FieldBlock>
          </Card>
        </Enter>

        <Enter i={4 + PHASES.length}>
          <View
            style={{
              flexDirection: 'row',
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.surface,
              paddingVertical: 14,
            }}
            accessible
            accessibilityLabel={`Points so far: ${PHASES.map((p) => `${p.label} ${pts[p.key]}`).join(', ')}, total ${pts.total}`}>
            {[...PHASES.map((p) => ({ label: p.label, value: pts[p.key], strong: false })), { label: 'Total', value: pts.total, strong: true }].map(
              (s, i) => (
                <View
                  key={s.label}
                  style={{ flex: 1, alignItems: 'center', gap: 2, borderLeftWidth: i ? 1 : 0, borderLeftColor: c.border }}>
                  <T size={12} color={s.strong ? 'text' : 'text2'} w={s.strong ? 600 : 400}>
                    {s.label}
                  </T>
                  <T size={20} w={600} mono color={s.strong ? c.accent : c.text}>
                    {s.value}
                  </T>
                </View>
              ),
            )}
          </View>
        </Enter>

        <Enter i={5 + PHASES.length}>
          <SubmitButton label="Save Match Sheet" state={flow.state} status={flow.status} onPress={save} />
        </Enter>
      </View>
    </Screen>
  );
}

function CardHead({ title, right }: { title: string; right?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
      <T size={17} w={600} ls={-0.01} accessibilityRole="header">
        {title}
      </T>
      {right ? (
        <T size={13} mono color="text2">
          {right}
        </T>
      ) : null}
    </View>
  );
}
