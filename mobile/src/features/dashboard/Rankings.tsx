/* "Team rankings": a sortable table that scrolls sideways on phones. */
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { PHASES } from '@/config/game';
import { Muted, SectionHead, Tag } from '@/features/dashboard/parts';
import { EXTRA_COLUMNS, fieldStat, fmt, sortTeams, type TeamStats } from '@/lib/stats';
import { useTheme } from '@/state/theme';
import { EmptyBox } from '@/ui/Card';
import { Input } from '@/ui/Field';
import { Press } from '@/ui/Press';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

type Col = { key: string; label: string; width: number; left?: boolean; hint: string };

const COLS: Col[] = [
  { key: 'team', label: 'Team', width: 104, left: true, hint: 'Team number' },
  { key: 'n', label: 'M', width: 40, hint: 'Match records' },
  ...PHASES.map((p) => ({ key: `p:${p.key}`, label: p.label, width: 70, hint: `Average ${p.label} points` })),
  { key: 'total', label: 'Avg', width: 56, hint: 'Average total points' },
  { key: 'best', label: 'Best', width: 54, hint: 'Best match total' },
  { key: 'sd', label: '±', width: 50, hint: 'Spread between matches. Lower is more consistent.' },
  { key: 'score', label: 'Score', width: 62, hint: 'Avg points minus half the spread. Used to pick partners.' },
  ...EXTRA_COLUMNS.map((f) => ({
    key: `f:${f.key}`,
    label: f.label,
    width: 92,
    hint: f.type === 'bool' ? `% of matches: ${f.label}` : `Average ${f.label}`,
  })),
];

const ROW_H = 46;

export function Rankings({ teams, ourTeam, onOpen }: { teams: TeamStats[]; ourTeam: number; onOpen: (team: number) => void }) {
  const { c } = useTheme();
  const [filter, setFilter] = useState('');
  const [sortKey, setSortKey] = useState('score');
  const [dir, setDir] = useState<1 | -1>(-1);

  const sortBy = (key: string) => {
    if (key === sortKey) setDir(dir === 1 ? -1 : 1);
    else {
      setSortKey(key);
      setDir(key === 'team' || key === 'sd' ? 1 : -1);
    }
  };

  const rows = sortTeams(
    teams.filter((t) => !filter || String(t.team).includes(filter)),
    sortKey,
    dir,
  );

  const cell = (col: Col, t: TeamStats): { text: string; strong?: boolean; faint?: boolean; tone?: string } => {
    switch (col.key) {
      case 'n':
        return { text: String(t.n) };
      case 'total':
        return { text: fmt(t.avg.total), strong: true };
      case 'best':
        return { text: fmt(t.best, 0) };
      case 'sd':
        return { text: t.n > 1 ? fmt(t.sd) : '—', faint: true };
      case 'score':
        return { text: fmt(t.score), strong: true };
    }
    if (col.key.startsWith('p:')) return { text: fmt(t.avg[col.key.slice(2) as keyof TeamStats['avg']]) };
    const f = EXTRA_COLUMNS.find((x) => `f:${x.key}` === col.key);
    if (!f) return { text: '—' };
    const v = t.field[f.key];
    return { text: fieldStat(f, v), tone: f.key === 'brk' && Number(v) > 0.2 ? c.bad : undefined };
  };

  return (
    <View style={{ gap: 12 }}>
      <SectionHead
        title="Team rankings"
        right={
          teams.length ? (
            <Input
              value={filter}
              onChangeText={(t) => setFilter(t.replace(/\D/g, '').slice(0, 5))}
              placeholder="Filter team #"
              keyboardType="number-pad"
              inputMode="numeric"
              mono
              height={40}
              style={{ width: 150, fontSize: 14 }}
              accessibilityLabel="Filter by team number"
            />
          ) : null
        }
      />

      {!teams.length ? (
        <EmptyBox style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
          <T size={15} w={600}>
            No scouting data yet
          </T>
          <T size={14} color="text2">
            Scan a QR code, import a photo, or paste code text.
          </T>
        </EmptyBox>
      ) : (
        <View style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, overflow: 'hidden' }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
            <View style={{ flexGrow: 1 }}>
              {/* header */}
              <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: c.borderStrong, backgroundColor: c.surface2 }}>
                {COLS.map((col) => {
                  const sorted = col.key === sortKey;
                  return (
                    <Press
                      key={col.key}
                      onPress={() => sortBy(col.key)}
                      scaleTo={0.96}
                      accessibilityRole="button"
                      accessibilityLabel={`Sort by ${col.hint}`}
                      accessibilityState={{ selected: sorted }}
                      accessibilityHint={sorted ? (dir === 1 ? 'Sorted low to high' : 'Sorted high to low') : undefined}
                      style={{
                        width: col.width,
                        flexGrow: col.left ? 1 : 0,
                        minHeight: 44,
                        paddingHorizontal: 8,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: col.left ? 'flex-start' : 'flex-end',
                        gap: 2,
                      }}>
                      <T size={12} w={sorted ? 700 : 500} color={sorted ? c.text : c.text2} numberOfLines={2} style={{ textAlign: col.left ? 'left' : 'right', flexShrink: 1 }}>
                        {col.label}
                      </T>
                      {sorted ? (
                        <T size={10} color={c.accent}>
                          {dir === 1 ? '▲' : '▼'}
                        </T>
                      ) : null}
                    </Press>
                  );
                })}
              </View>

              {/* rows */}
              {rows.length ? (
                rows.map((t, i) => {
                  const isUs = t.team === ourTeam;
                  return (
                    <Press
                      key={t.team}
                      onPress={() => onOpen(t.team)}
                      scaleTo={1}
                      accessibilityRole="button"
                      accessibilityLabel={`Team ${t.team}, rank ${i + 1}, ${fmt(t.avg.total)} average points`}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        height: ROW_H,
                        borderTopWidth: i ? 1 : 0,
                        borderTopColor: c.border,
                        backgroundColor: isUs ? c.ours : 'transparent',
                      }}
                      pressedStyle={{ backgroundColor: c.surface2 }}>
                      {COLS.map((col) => {
                        if (col.key === 'team') {
                          return (
                            <View
                              key={col.key}
                              style={{ width: col.width, flexGrow: 1, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                              <T size={14} w={700} mono>
                                {t.team}
                              </T>
                              {isUs ? <Tag label="US" strong /> : null}
                              {t.pits.length ? <Tag label="PIT" /> : null}
                            </View>
                          );
                        }
                        const v = cell(col, t);
                        return (
                          <T
                            key={col.key}
                            size={13}
                            mono
                            w={v.strong ? 700 : 400}
                            color={v.tone ?? (v.faint ? c.text3 : v.strong ? c.text : c.text2)}
                            style={{ width: col.width, paddingHorizontal: 8, textAlign: 'right' }}
                            numberOfLines={1}>
                            {v.text}
                          </T>
                        );
                      })}
                    </Press>
                  );
                })
              ) : (
                <View style={{ padding: 14 }}>
                  <Muted>{`No teams match “${filter}”.`}</Muted>
                </View>
              )}
            </View>
          </ScrollView>
        </View>
      )}
    </View>
  );
}
