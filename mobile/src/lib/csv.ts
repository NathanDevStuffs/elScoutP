/* CSV / spreadsheet exports (same columns as the website dashboard). */
import { MATCH_FIELDS, PHASES, PIT_FIELDS, type Field } from '@/config/game';
import { formatValue, matchPoints, type FieldValue, type ScoutRecord } from '@/lib/records';
import { computeTeams } from '@/lib/stats';

export type ExportKind = 'teams' | 'matches' | 'pits';
type Cell = string | number | null | undefined;

function csvCell(v: Cell): string {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v);
  if (typeof v === 'string' && /^[=+@\t\r]/.test(s)) s = "'" + s; // stop spreadsheets running it as a formula
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (rows: Cell[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n');

/** Tab-separated: pastes into Google Sheets / Excel as columns. */
export const toTsv = (rows: Cell[][]) =>
  rows
    .map((r) =>
      r
        .map((v) =>
          csvCell(v)
            .replace(/^"|"$/g, '')
            .replace(/""/g, '"')
            .replace(/[\t\r\n]+/g, ' '),
        )
        .join('\t'),
    )
    .join('\n');

function rawCell(f: Field, v: FieldValue | undefined): Cell {
  if (v === undefined) return '';
  if (Array.isArray(v)) return v.join('; ');
  if (f.type === 'bool') return v ? 1 : 0;
  return typeof v === 'boolean' ? String(v) : v;
}

const iso = (ts: number) => new Date(ts * 1000).toISOString();
const phaseLabel = (key: string | undefined) => PHASES.find((p) => p.key === key)?.label ?? '';

export function buildRows(kind: ExportKind, records: ScoutRecord[]): Cell[][] {
  if (kind === 'teams') {
    const teams = computeTeams(records).sort((a, b) => (b.score ?? -1e9) - (a.score ?? -1e9));
    const header: Cell[] = [
      'Team',
      'Matches',
      ...PHASES.map((p) => `Avg ${p.label}`),
      'Avg total',
      'Best',
      'Std dev',
      'Score',
      ...MATCH_FIELDS.map((f) => `${f.phase ? phaseLabel(f.phase) + ' ' : ''}${f.label}${f.type === 'bool' ? ' %' : ''}`),
      ...PIT_FIELDS.map((f) => `Pit: ${f.label}`),
    ];
    const rows = teams.map((t): Cell[] => [
      t.team,
      t.n,
      ...PHASES.map((p) => t.avg[p.key]),
      t.avg.total,
      t.best,
      t.n > 1 ? t.sd : null,
      t.score,
      ...MATCH_FIELDS.map((f): Cell => {
        const v = t.field[f.key];
        if (v === undefined) return null;
        if (f.type === 'bool') return Math.round(Number(v) * 100);
        if (f.type === 'choice') return formatValue(f, String(v));
        return v;
      }),
      ...PIT_FIELDS.map((f) => (t.pits[0] ? rawCell(f, t.pits[0].data[f.key]) : null)),
    ]);
    return [header, ...rows];
  }

  if (kind === 'matches') {
    const recs = records
      .filter((r) => r.kind === 'match')
      .sort((a, b) => (a.match ?? 0) - (b.match ?? 0) || a.team - b.team);
    const header: Cell[] = [
      'Match',
      'Team',
      'Alliance',
      'Scout',
      'Event',
      'Time',
      ...MATCH_FIELDS.map((f) => f.key),
      ...PHASES.map((p) => `${p.label} pts`),
      'Total pts',
      'Notes',
      'Record id',
    ];
    const rows = recs.map((r): Cell[] => {
      const pts = matchPoints(r);
      return [
        r.match,
        r.team,
        r.alliance,
        r.scout,
        r.event,
        iso(r.ts),
        ...MATCH_FIELDS.map((f) => rawCell(f, r.data[f.key])),
        ...PHASES.map((p) => pts[p.key]),
        pts.total,
        r.notes,
        r.id,
      ];
    });
    return [header, ...rows];
  }

  const recs = records.filter((r) => r.kind === 'pit').sort((a, b) => a.team - b.team);
  const header: Cell[] = ['Team', 'Scout', 'Event', 'Time', ...PIT_FIELDS.map((f) => f.label), 'Notes', 'Record id'];
  const rows = recs.map((r): Cell[] => [
    r.team,
    r.scout,
    r.event,
    iso(r.ts),
    ...PIT_FIELDS.map((f) => rawCell(f, r.data[f.key])),
    r.notes,
    r.id,
  ]);
  return [header, ...rows];
}

/** e.g. 2026-12-11-14-05, for file names. */
export const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
