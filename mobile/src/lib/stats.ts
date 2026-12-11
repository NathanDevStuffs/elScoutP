/* Team statistics for the dashboard (same maths as the website's dashboard.js). */
import { MATCH_FIELDS, PHASES, type Field, type PhaseKey } from '@/config/game';
import { formatValue, matchPoints, type FieldValue, type Points, type ScoutRecord } from '@/lib/records';

export type MatchEntry = { rec: ScoutRecord; pts: Points };

export type TeamStats = {
  team: number;
  matches: MatchEntry[];
  /** Newest first. */
  pits: ScoutRecord[];
  n: number;
  avg: Record<PhaseKey | 'total', number | null>;
  best: number | null;
  sd: number;
  /** Avg points minus half the spread. Used to rank partners. */
  score: number | null;
  /** Per-field: % (0–1) for yes/no, mean for numbers, most common for choices. */
  field: Record<string, number | string>;
};

export const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

export const stdev = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};

/** 1 decimal place, trailing ".0" dropped, "—" for nothing. */
export function fmt(n: number | null | undefined, d = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return Number(n).toFixed(d).replace(/\.0+$/, '');
}

function mostCommon(vals: FieldValue[]): string {
  const counts: Record<string, number> = {};
  for (const v of vals) counts[String(v)] = (counts[String(v)] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}

export function computeTeams(records: ScoutRecord[]): TeamStats[] {
  const map = new Map<number, TeamStats>();
  const get = (team: number) => {
    let t = map.get(team);
    if (!t) {
      t = {
        team,
        matches: [],
        pits: [],
        n: 0,
        avg: { auto: null, teleop: null, endgame: null, total: null },
        best: null,
        sd: 0,
        score: null,
        field: {},
      };
      map.set(team, t);
    }
    return t;
  };

  for (const r of records) {
    const t = get(r.team);
    if (r.kind === 'match') t.matches.push({ rec: r, pts: matchPoints(r) });
    else t.pits.push(r);
  }

  for (const t of map.values()) {
    t.matches.sort((a, b) => (a.rec.match ?? 0) - (b.rec.match ?? 0) || a.rec.ts - b.rec.ts);
    t.pits.sort((a, b) => b.ts - a.ts);
    t.n = t.matches.length;
    for (const p of PHASES) t.avg[p.key] = t.n ? mean(t.matches.map((m) => m.pts[p.key])) : null;
    const totals = t.matches.map((m) => m.pts.total);
    t.avg.total = t.n ? mean(totals) : null;
    t.best = t.n ? Math.max(...totals) : null;
    t.sd = stdev(totals);
    t.score = t.n && t.avg.total !== null ? t.avg.total - 0.5 * t.sd : null;

    for (const f of MATCH_FIELDS) {
      const vals = t.matches.map((m) => m.rec.data[f.key]).filter((v): v is FieldValue => v !== undefined);
      if (!vals.length) continue;
      if (f.type === 'bool') t.field[f.key] = vals.filter(Boolean).length / vals.length;
      else if (f.type === 'choice' || f.type === 'multi' || f.type === 'text') t.field[f.key] = mostCommon(vals);
      else t.field[f.key] = mean(vals.map(Number));
    }
  }
  return [...map.values()];
}

/** A team's per-field number for tables: "40%" for yes/no, "3.4" for numbers. */
export function fieldStat(f: Field, v: number | string | undefined): string {
  if (v === undefined) return '—';
  if (f.type === 'bool') return `${Math.round(Number(v) * 100)}%`;
  if (f.type === 'choice') return formatValue(f, String(v));
  if (typeof v === 'string') return v;
  return fmt(v);
}

export type SortKey = string;

export function sortValue(t: TeamStats, key: SortKey): number | string | null {
  if (key === 'team') return t.team;
  if (key === 'n') return t.n;
  if (key === 'total') return t.avg.total;
  if (key === 'best') return t.best;
  if (key === 'sd') return t.n > 1 ? t.sd : null;
  if (key === 'score') return t.score;
  if (key.startsWith('p:')) return t.avg[key.slice(2) as PhaseKey];
  if (key.startsWith('f:')) return t.field[key.slice(2)] ?? null;
  return null;
}

/** Sort teams; blanks always go last. dir = 1 ascending, -1 descending. */
export function sortTeams(teams: TeamStats[], key: SortKey, dir: 1 | -1): TeamStats[] {
  return [...teams].sort((a, b) => {
    const va = sortValue(a, key);
    const vb = sortValue(b, key);
    if (va === vb) return a.team - b.team;
    if (va === null || va === undefined) return 1;
    if (vb === null || vb === undefined) return -1;
    return (va < vb ? -1 : 1) * dir;
  });
}

/** Match fields that score no points but are still worth a column (driver skill, broke …). */
export const EXTRA_COLUMNS = MATCH_FIELDS.filter(
  (f) => !f.phase && (f.type === 'bool' || f.type === 'rating' || f.type === 'count'),
);
