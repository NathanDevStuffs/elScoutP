/*
 * Who would be a good alliance partner for us?
 *
 * Every scouted team (except us) gets a "fit" score:
 *
 *   fit = steady points − breakdown cost + cover bonus
 *
 *   steady points  their average, pulled toward the field average when they've
 *                  only been seen once or twice, minus half the spread between
 *                  their matches (so a steady 40 beats a 10-or-70 team)
 *   breakdown cost the share of matches they were disabled / no-show, times
 *                  half their average
 *   cover bonus    for each phase (Auto / TeleOp / Endgame) where WE are below
 *                  the field median, half of how far THEY are above it
 *
 * Plus plain-English reasons ("Top 25% Auto", "Never disabled") and warnings
 * ("Disabled in 2 of 5", "Only 1 match scouted") so the pick can be argued.
 */
import { PHASES, type PhaseKey } from '@/config/game';
import { fmt, mean, type TeamStats } from '@/lib/stats';

export type Fit = {
  team: number;
  stats: TeamStats;
  fit: number;
  /** Our avg + their avg, when we have match data for both. */
  projected: number | null;
  strengths: string[];
  warnings: string[];
};

export type AllianceView = {
  /** Best fit first. */
  fits: Fit[];
  /** Phases where our average is below the field median (empty if we haven't been scouted). */
  ourWeak: PhaseKey[];
  ourScouted: boolean;
};

/** How many "imaginary average matches" to blend in when shrinking a small sample. */
const PRIOR_MATCHES = 1;

function quantile(xs: number[], q: number): number {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const pos = (s.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return s[lo] + (s[hi] - s[lo]) * (pos - lo);
}

const num = (v: number | string | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const phaseLabel = (k: PhaseKey) => PHASES.find((p) => p.key === k)?.label ?? k;

export function allianceView(teams: TeamStats[], ourTeam: number): AllianceView {
  const scored = teams.filter((t) => t.n && t.avg.total !== null);
  const ours = scored.find((t) => t.team === ourTeam);
  if (!scored.length) return { fits: [], ourWeak: [], ourScouted: !!ours };

  const totals = scored.map((t) => t.avg.total as number);
  const fieldMean = mean(totals);
  const spreads = scored.filter((t) => t.n > 1).map((t) => t.sd);
  const pooledSd = spreads.length ? mean(spreads) : 0;

  const phaseVals = (k: PhaseKey) => scored.map((t) => t.avg[k] ?? 0);
  const median = Object.fromEntries(PHASES.map((p) => [p.key, quantile(phaseVals(p.key), 0.5)])) as Record<PhaseKey, number>;
  const top25 = Object.fromEntries(PHASES.map((p) => [p.key, quantile(phaseVals(p.key), 0.75)])) as Record<PhaseKey, number>;
  const penVals = scored.map((t) => num(t.field.pen)).filter((v): v is number => v !== undefined);
  const fieldPen = penVals.length ? mean(penVals) : 0;

  const ourWeak = ours ? PHASES.map((p) => p.key).filter((k) => (ours.avg[k] ?? 0) < median[k]) : [];

  const fits: Fit[] = scored
    .filter((t) => t.team !== ourTeam)
    .map((t) => {
      const avg = t.avg.total as number;
      const shrunk = (t.n * avg + PRIOR_MATCHES * fieldMean) / (t.n + PRIOR_MATCHES);
      const sd = t.n > 1 ? t.sd : pooledSd;
      const brk = num(t.field.brk) ?? 0;
      const broken = Math.round(brk * t.n);

      const strengths: string[] = [];
      const warnings: string[] = [];

      let cover = 0;
      for (const k of ourWeak) {
        const gain = (t.avg[k] ?? 0) - median[k];
        if (gain > 0) {
          cover += gain * 0.5;
          strengths.push(`Covers our ${phaseLabel(k)}`);
        }
      }

      for (const p of PHASES) {
        const v = t.avg[p.key] ?? 0;
        if (scored.length >= 4 && v > 0 && v >= top25[p.key] && !strengths.includes(`Covers our ${p.label}`))
          strengths.push(`Top 25% ${p.label}`);
      }
      if (t.n >= 3 && avg > 0 && t.sd <= avg * 0.15) strengths.push('Very consistent');
      if (t.n >= 2 && broken === 0) strengths.push('Never disabled');
      const drv = num(t.field.drv);
      if (drv !== undefined && drv >= 4) strengths.push(`Driver ${fmt(drv)}/5`);
      const def = num(t.field.def);
      if (def !== undefined && def >= 0.4) strengths.push('Plays defense');
      if (typeof t.field.park === 'string' && (t.field.park === 'Full' || t.field.park === 'Double'))
        strengths.push(`Usually parks ${t.field.park}`);

      if (broken > 0) warnings.push(`Disabled in ${broken} of ${t.n}`);
      if (t.n === 1) warnings.push('Only 1 match scouted');
      if (t.n > 1 && avg > 0 && t.sd > avg * 0.35) warnings.push(`Up-and-down (±${fmt(t.sd)})`);
      const pen = num(t.field.pen);
      if (pen !== undefined && pen >= 1 && pen > fieldPen * 1.5) warnings.push(`Penalties ${fmt(pen)}/match`);
      const pit = t.pits[0];
      if (pit && pit.data.auto === false) warnings.push('No auto (pit)');

      return {
        team: t.team,
        stats: t,
        fit: shrunk - 0.5 * sd - brk * avg * 0.5 + cover,
        projected: ours ? (ours.avg.total as number) + avg : null,
        strengths,
        warnings,
      };
    })
    .sort((a, b) => b.fit - a.fit || a.team - b.team);

  return { fits, ourWeak, ourScouted: !!ours };
}

export { phaseLabel };
