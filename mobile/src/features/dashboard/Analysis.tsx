/* Totals tiles, best partners and the pit directory (website right column). */
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { PHASES, PIT_FIELDS } from '@/config/game';
import { Muted, Reason, SectionHead, StatChip } from '@/features/dashboard/parts';
import { allianceView, phaseLabel } from '@/lib/alliance';
import { formatValue, type ScoutRecord } from '@/lib/records';
import { fmt, type TeamStats } from '@/lib/stats';
import { useTheme } from '@/state/theme';
import { Button } from '@/ui/Buttons';
import { EmptyBox } from '@/ui/Card';
import { Grid } from '@/ui/Choice';
import { Press } from '@/ui/Press';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

export function Tiles({ teams, records, columns }: { teams: TeamStats[]; records: ScoutRecord[]; columns: number }) {
  const { c } = useTheme();
  const matchRecs = records.filter((r) => r.kind === 'match');
  const top = teams.filter((t) => t.n).sort((a, b) => (b.avg.total ?? 0) - (a.avg.total ?? 0))[0];
  const tiles = [
    { label: 'Records scanned', value: String(records.length) },
    { label: 'Teams scouted', value: String(teams.length) },
    { label: 'Matches covered', value: String(new Set(matchRecs.map((r) => r.match)).size) },
    { label: 'Top avg points', value: top ? fmt(top.avg.total) : '—', sub: top ? `Team ${top.team}` : undefined },
  ];
  return (
    <Grid columns={columns} gap={10}>
      {tiles.map((t) => (
        <View
          key={t.label}
          accessible
          accessibilityLabel={`${t.label}: ${t.value}${t.sub ? `, ${t.sub}` : ''}`}
          style={{
            minHeight: 92,
            padding: 14,
            borderRadius: radius.lg,
            backgroundColor: c.surface,
            borderWidth: 1,
            borderColor: c.border,
            justifyContent: 'space-between',
            gap: 6,
          }}>
          <T size={12} color="text2" numberOfLines={1}>
            {t.label}
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <T size={26} w={600} mono ls={-0.02}>
              {t.value}
            </T>
            {t.sub ? (
              <T size={12} color="text3">
                {t.sub}
              </T>
            ) : null}
          </View>
        </View>
      ))}
    </Grid>
  );
}

const PICKS_SHOWN = 3;
const PICKS_MORE = 9;

export function Partners({ teams, ourTeam, onOpen }: { teams: TeamStats[]; ourTeam: number; onOpen: (team: number) => void }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const [more, setMore] = useState(false);
  const { fits, ourWeak, ourScouted } = allianceView(teams, ourTeam);
  const shown = fits.slice(0, more ? PICKS_MORE : PICKS_SHOWN);

  const usLine = !ourTeam
    ? 'Set “Our team #” to get picks that cover our weak spots.'
    : !ourScouted
      ? `Scan some of team ${ourTeam}'s matches to see who covers our weak spots.`
      : ourWeak.length
        ? `Our weak spots vs the field: ${ourWeak.map(phaseLabel).join(', ')} — picks that are strong there rank higher.`
        : 'We are at or above the field median in every phase — picks are ranked on their own strength.';

  return (
    <View style={{ gap: 12 }}>
      <SectionHead
        title="Best alliance partners"
        note="Ranked on points, consistency, reliability and how well they cover our weak spots"
        right={
          fits.length > PICKS_SHOWN ? (
            <Button label={more ? 'Show top 3' : `Show top ${Math.min(PICKS_MORE, fits.length)}`} size="sm" onPress={() => setMore(!more)} />
          ) : undefined
        }
      />
      {!fits.length ? (
        <Muted>Scan some match records to see partner recommendations.</Muted>
      ) : (
        <>
          <T size={13} color="text2">
            {usLine}
          </T>
          <Grid columns={width >= 640 ? 3 : 1} gap={10}>
            {shown.map((f, i) => {
              const t = f.stats;
              return (
                <Press
                  key={t.team}
                  onPress={() => onOpen(t.team)}
                  accessibilityRole="button"
                  accessibilityLabel={`Pick ${i + 1}: team ${t.team}, ${fmt(t.avg.total)} average points. ${[...f.strengths, ...f.warnings].join(', ')}`}
                  scaleTo={0.98}
                  style={{
                    padding: 16,
                    gap: 10,
                    borderRadius: radius.lg,
                    backgroundColor: c.surface,
                    borderWidth: 1,
                    borderColor: i === 0 ? c.borderStrong : c.border,
                  }}
                  pressedStyle={{ backgroundColor: c.surface2, borderColor: c.borderStrong }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                    <T size={24} w={700} mono ls={-0.02}>
                      {t.team}
                    </T>
                    <T size={12} w={700} color={c.accent}>{`#${i + 1} pick`}</T>
                  </View>
                  <T size={13} color="text2">
                    {`${fmt(t.avg.total)} avg pts · ${t.n} match${t.n === 1 ? '' : 'es'}${t.n > 1 ? ` · ±${fmt(t.sd)}` : ''}`}
                  </T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {PHASES.map((p) => (
                      <StatChip key={p.key} label={p.label} value={fmt(t.avg[p.key])} />
                    ))}
                  </View>
                  {f.strengths.length || f.warnings.length ? (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {f.strengths.map((s) => (
                        <Reason key={s} label={s} />
                      ))}
                      {f.warnings.map((s) => (
                        <Reason key={s} label={s} warn />
                      ))}
                    </View>
                  ) : null}
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
                    {f.projected !== null ? (
                      <T size={13} color="text2">
                        With us: <T size={13} w={700} mono>{`~${fmt(f.projected, 0)} pts`}</T>
                      </T>
                    ) : (
                      <View />
                    )}
                    <T size={12} color="text3">
                      Fit <T size={12} w={700} mono color="text2">{fmt(f.fit)}</T>
                    </T>
                  </View>
                </Press>
              );
            })}
          </Grid>
        </>
      )}
    </View>
  );
}

const PIT_SHOWN = PIT_FIELDS.slice(0, 3);

export function PitDirectory({ teams, onOpen }: { teams: TeamStats[]; onOpen: (team: number) => void }) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const withPit = teams.filter((t) => t.pits.length).sort((a, b) => a.team - b.team);
  const columns = width >= 1000 ? 3 : width >= 560 ? 2 : 1;

  return (
    <View style={{ gap: 12 }}>
      <SectionHead
        title="Pit scouting directory"
        right={
          <T size={12} mono color="text3">
            {`${withPit.length} team${withPit.length === 1 ? '' : 's'}`}
          </T>
        }
      />
      {!withPit.length ? (
        <EmptyBox>
          <T size={14} color="text2">
            No pit scouting records imported yet.
          </T>
        </EmptyBox>
      ) : (
        <Grid columns={columns} gap={10}>
          {withPit.map((t) => {
            const p = t.pits[0];
            return (
              <Press
                key={t.team}
                onPress={() => onOpen(t.team)}
                accessibilityRole="button"
                accessibilityLabel={`Team ${t.team} pit sheet`}
                scaleTo={0.98}
                style={{ padding: 14, gap: 8, borderRadius: radius.lg, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}
                pressedStyle={{ backgroundColor: c.surface2, borderColor: c.borderStrong }}>
                <T size={20} w={700} mono>
                  {t.team}
                </T>
                <View style={{ gap: 4 }}>
                  {PIT_SHOWN.map((f) => (
                    <View key={f.key} style={{ flexDirection: 'row', gap: 8 }}>
                      <T size={12} color="text3" style={{ width: 110 }} numberOfLines={1}>
                        {f.label}
                      </T>
                      <T size={13} w={500} style={{ flex: 1 }} numberOfLines={2}>
                        {formatValue(f, p.data[f.key])}
                      </T>
                    </View>
                  ))}
                </View>
                {p.scout ? (
                  <T size={12} color="text3">
                    by {p.scout}
                  </T>
                ) : null}
              </Press>
            );
          })}
        </Grid>
      )}
    </View>
  );
}
