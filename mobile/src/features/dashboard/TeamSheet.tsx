/* Everything known about one team (website's team dialog). */
import type { ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MATCH_FIELDS, PHASES, PIT_FIELDS } from '@/config/game';
import { KeyValues, Muted, Reason, Tag } from '@/features/dashboard/parts';
import { allianceView, type Fit } from '@/lib/alliance';
import { confirmAsync } from '@/lib/confirm';
import { describe, formatValue, type ScoutRecord } from '@/lib/records';
import { fieldStat, fmt, type TeamStats } from '@/lib/stats';
import { useStore } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Button, IconButton } from '@/ui/Buttons';
import { Grid } from '@/ui/Choice';
import { T } from '@/ui/T';
import { SHELL_WIDTH, radius } from '@/ui/tokens';
import { ToastProvider, useToast } from '@/ui/Toast';

export function TeamSheet({
  team,
  teams,
  ourTeam,
  onClose,
}: {
  team: number | null;
  teams: TeamStats[];
  ourTeam: number;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const t = team === null ? undefined : teams.find((x) => x.team === team);
  const fits = t && t.team !== ourTeam ? allianceView(teams, ourTeam).fits : [];
  const rank = t ? fits.findIndex((f) => f.team === t.team) : -1;

  return (
    <Modal
      visible={!!t}
      animationType="slide"
      presentationStyle="pageSheet"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}>
      {/* own toast layer: the modal sits above the app's one */}
      <ToastProvider>
        <View style={{ flex: 1, backgroundColor: c.bg }}>{t ? <SheetBody t={t} isUs={t.team === ourTeam} fit={fits[rank]} rank={rank} of={fits.length} onClose={onClose} /> : null}</View>
      </ToastProvider>
    </Modal>
  );
}

function SheetBody({
  t,
  isUs,
  fit,
  rank,
  of,
  onClose,
}: {
  t: TeamStats;
  isUs: boolean;
  fit?: Fit;
  rank: number;
  of: number;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { deleteRecord } = useStore();

  const remove = async (rec: ScoutRecord) => {
    if (!(await confirmAsync('Delete this record?', describe(rec)))) return;
    deleteRecord(rec.id);
    toast('Record deleted', 'warn');
  };

  const pit = t.pits[0];
  const notes = [
    ...t.matches.filter((m) => m.rec.notes).map((m) => ({ who: `Match ${m.rec.match}${m.rec.scout ? ` · ${m.rec.scout}` : ''}`, text: m.rec.notes })),
    ...t.pits.filter((p) => p.notes).map((p) => ({ who: `Pit${p.scout ? ` · ${p.scout}` : ''}`, text: p.notes })),
  ];
  const minis = [
    { label: 'Matches', value: String(t.n) },
    ...PHASES.map((p) => ({ label: `Avg ${p.label}`, value: fmt(t.avg[p.key]) })),
    { label: 'Avg total', value: fmt(t.avg.total) },
    { label: 'Best', value: fmt(t.best, 0) },
    { label: 'Spread ±', value: t.n > 1 ? fmt(t.sd) : '—' },
  ];
  const cols = [
    { label: 'Match', width: 58, left: true },
    { label: 'Alliance', width: 70, left: true },
    ...PHASES.map((p) => ({ label: p.label, width: 70, left: false })),
    { label: 'Total', width: 56, left: false },
    { label: 'Scout', width: 96, left: true },
    { label: '', width: 48, left: false },
  ];

  return (
    <ScrollView
      contentContainerStyle={{
        paddingTop: Math.max(insets.top, 16) + 4,
        paddingBottom: insets.bottom + 32,
        paddingHorizontal: 16,
      }}>
      <View style={{ width: '100%', maxWidth: SHELL_WIDTH + 200, alignSelf: 'center', gap: 22 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T size={28} w={600} ls={-0.03} accessibilityRole="header">
              Team <T size={28} w={700} mono>{t.team}</T>
            </T>
            {isUs ? <Tag label="US" strong /> : null}
          </View>
          <IconButton icon="x" label="Close" onPress={onClose} />
        </View>

        {t.n ? (
          <>
            <Grid columns={3} gap={8}>
              {minis.map((m) => (
                <View
                  key={m.label}
                  style={{ padding: 10, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, gap: 2 }}>
                  <T size={11} color="text2" numberOfLines={1}>
                    {m.label}
                  </T>
                  <T size={18} w={700} mono>
                    {m.value}
                  </T>
                </View>
              ))}
            </Grid>

            {fit ? (
              <Section title="As our alliance partner">
                <View style={{ padding: 14, gap: 10, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <T size={14} w={600}>
                      {`#${rank + 1} of ${of} picks`}
                    </T>
                    <T size={13} color="text2">
                      {fit.projected !== null ? (
                        <>
                          With us: <T size={13} w={700} mono>{`~${fmt(fit.projected, 0)} pts`}</T> ·{' '}
                        </>
                      ) : null}
                      Fit <T size={13} w={700} mono>{fmt(fit.fit)}</T>
                    </T>
                  </View>
                  {fit.strengths.length || fit.warnings.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {fit.strengths.map((s) => (
                        <Reason key={s} label={s} />
                      ))}
                      {fit.warnings.map((s) => (
                        <Reason key={s} label={s} warn />
                      ))}
                    </View>
                  ) : (
                    <T size={13} color="text2">
                      Nothing stands out either way yet.
                    </T>
                  )}
                </View>
              </Section>
            ) : null}

            <Section title="Matches">
              <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, overflow: 'hidden', backgroundColor: c.surface }}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
                  <View style={{ flexGrow: 1 }}>
                    <View style={{ flexDirection: 'row', backgroundColor: c.surface2, borderBottomWidth: 1, borderBottomColor: c.borderStrong }}>
                      {cols.map((col, i) => (
                        <T
                          key={i}
                          size={12}
                          w={500}
                          color="text2"
                          style={{ width: col.width, flexGrow: col.label === 'Scout' ? 1 : 0, paddingHorizontal: 8, paddingVertical: 10, textAlign: col.left ? 'left' : 'right' }}>
                          {col.label}
                        </T>
                      ))}
                    </View>
                    {t.matches.map((m, i) => (
                      <View
                        key={m.rec.id}
                        style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, borderTopWidth: i ? 1 : 0, borderTopColor: c.border }}>
                        <T size={13} w={700} mono style={{ width: 58, paddingHorizontal: 8 }}>
                          {m.rec.match}
                        </T>
                        <T
                          size={13}
                          w={600}
                          color={m.rec.alliance === 'R' ? c.red : m.rec.alliance === 'B' ? c.blue : c.text3}
                          style={{ width: 70, paddingHorizontal: 8 }}>
                          {m.rec.alliance === 'R' ? 'Red' : m.rec.alliance === 'B' ? 'Blue' : '—'}
                        </T>
                        {PHASES.map((p) => (
                          <T key={p.key} size={13} mono color="text2" style={{ width: 70, paddingHorizontal: 8, textAlign: 'right' }}>
                            {m.pts[p.key]}
                          </T>
                        ))}
                        <T size={13} w={700} mono style={{ width: 56, paddingHorizontal: 8, textAlign: 'right' }}>
                          {m.pts.total}
                        </T>
                        <T size={13} color="text2" numberOfLines={1} style={{ width: 96, flexGrow: 1, paddingHorizontal: 8 }}>
                          {m.rec.scout || '—'}
                        </T>
                        <View style={{ width: 48, alignItems: 'center' }}>
                          <IconButton icon="trash" label={`Delete match ${m.rec.match} record`} size={32} color={c.bad} onPress={() => remove(m.rec)} />
                        </View>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </View>
            </Section>

            <Section title="Per-action averages">
              <KeyValues
                rows={MATCH_FIELDS.map((f) => ({
                  label: `${f.phase ? `${PHASES.find((p) => p.key === f.phase)?.label ?? ''} · ` : ''}${f.label}`,
                  value: fieldStat(f, t.field[f.key]),
                  tone: f.key === 'brk' && Number(t.field[f.key]) > 0.2 ? c.bad : undefined,
                }))}
              />
            </Section>
          </>
        ) : (
          <Muted>No match records for this team yet.</Muted>
        )}

        <Section title="Pit scouting">
          {pit ? (
            <>
              <KeyValues rows={PIT_FIELDS.map((f) => ({ label: f.label, value: formatValue(f, pit.data[f.key]) }))} />
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <T size={12} color="text3" style={{ flexShrink: 1 }}>
                  {[t.pits.length > 1 ? `Latest of ${t.pits.length} pit records` : '', pit.scout ? `by ${pit.scout}` : ''].filter(Boolean).join(' · ')}
                </T>
                <Button label="Delete" icon="trash" size="sm" variant="danger" onPress={() => remove(pit)} />
              </View>
            </>
          ) : (
            <Muted>Not pit scouted yet.</Muted>
          )}
        </Section>

        {notes.length ? (
          <Section title="Scout comments">
            <View style={{ gap: 8 }}>
              {notes.map((n, i) => (
                <View key={i} style={{ padding: 12, gap: 4, borderRadius: radius.md, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
                  <T size={12} w={600} color="text3">
                    {n.who}
                  </T>
                  <T size={14}>{n.text}</T>
                </View>
              ))}
            </View>
          </Section>
        ) : null}
      </View>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <T size={15} w={600} accessibilityRole="header">
        {title}
      </T>
      {children}
    </View>
  );
}
