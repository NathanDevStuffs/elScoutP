/*
 * The QR code data format, shared by the forms (which make QR codes) and the
 * dashboard (which reads them). Same format as the website's js/common.js:
 *
 *   {"v":1,"k":"m","id":"…","t":12345,"m":7,"al":"R","s":"Ava","ts":1765390000,"d":{…},"c":"notes"}
 *
 * A sheet edited in the QR Queue keeps its id and gets "e" (unix seconds of
 * the edit). The dashboard swaps in a scan whose "e" is newer than what it has.
 *
 * See README.md for the full key list.
 */
import { GAME, MATCH_FIELDS, PHASES, PIT_FIELDS, type Field, type Option, type PhaseKey } from '@/config/game';

export type Kind = 'match' | 'pit';
export type FieldValue = string | number | boolean | string[];
export type RecordData = Record<string, FieldValue>;

export type ScoutRecord = {
  id: string;
  kind: Kind;
  team: number;
  /** Match number (match records only). */
  match?: number;
  alliance?: 'R' | 'B' | '';
  scout: string;
  event: string;
  /** Unix time in seconds. */
  ts: number;
  /** Unix time in seconds of the last edit in the QR Queue (absent if never edited). */
  edited?: number;
  notes: string;
  data: RecordData;
};

export type Points = Record<PhaseKey, number> & { total: number };

// ---------- small utils ----------

export function makeId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);

function toInt(v: unknown): number | null {
  const n = parseInt(String(v), 10);
  return Number.isFinite(n) ? n : null;
}

function clip(v: unknown, max: number): string {
  return v == null ? '' : String(v).trim().slice(0, max);
}

export type OptionObj = { value: string; label: string; points?: number };

/** Options can be written as plain strings or as {value, label, points}. */
export function optionsOf(field: Field): OptionObj[] {
  if (field.type !== 'choice' && field.type !== 'multi') return [];
  return field.options.map((o: Option) =>
    typeof o === 'object' ? { value: o.value, label: o.label ?? o.value, points: o.points } : { value: o, label: o },
  );
}

export function fieldsFor(kind: Kind): Field[] {
  return kind === 'match' ? MATCH_FIELDS : PIT_FIELDS;
}

// ---------- record normalising ----------

/** Turn a raw value from a QR code into the right type for its field. */
export function coerce(field: Field, raw: unknown): FieldValue | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  switch (field.type) {
    case 'bool':
      return raw === true || raw === 1 || raw === '1' || raw === 'true' || raw === 'y' || raw === 'Y';
    case 'count': {
      const n = Math.round(Number(raw));
      return Number.isFinite(n) && n >= 0 && n < 1000 ? n : undefined;
    }
    case 'rating': {
      const n = Number(raw);
      const max = field.max ?? 5;
      return Number.isFinite(n) && n >= 1 && n <= max ? n : undefined;
    }
    case 'choice':
      return clip(raw, 40) || undefined;
    case 'multi': {
      const list = Array.isArray(raw) ? raw : String(raw).split(',');
      const out = list.map((x) => clip(x, 40)).filter(Boolean);
      return out.length ? out.slice(0, 20) : undefined;
    }
    default:
      return clip(raw, 500) || undefined;
  }
}

type RawRecord = Record<string, unknown>;

/**
 * Accepts a record in either the short QR form ({k:"m", t:12345, …}) or the
 * long stored form ({kind:"match", team:12345, …}) and returns the long form.
 * Throws an Error with a readable message if it is unusable.
 */
export function normalizeRecord(input: unknown): ScoutRecord {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Not a scouting record');
  const raw = input as RawRecord;

  const k = raw.k ?? raw.kind;
  const kind: Kind | null = k === 'm' || k === 'match' ? 'match' : k === 'p' || k === 'pit' ? 'pit' : null;
  if (!kind) throw new Error('Unknown record type');

  const team = toInt(raw.t ?? raw.team);
  if (!team || team < 1 || team > 99999) throw new Error('Missing or bad team number');

  const rec: ScoutRecord = {
    id: clip(raw.id, 48),
    kind,
    team,
    scout: clip(raw.s ?? raw.scout, 40),
    event: clip(raw.ev ?? raw.event, 24),
    ts: toInt(raw.ts) || nowSeconds(),
    notes: clip(raw.c ?? raw.notes, 1000),
    data: {},
  };
  const edited = toInt(raw.e ?? raw.edited);
  if (edited && edited > 0) rec.edited = edited;

  if (kind === 'match') {
    rec.match = toInt(raw.m ?? raw.match) ?? undefined;
    if (!rec.match || rec.match < 1) throw new Error(`Team ${team}: missing match number`);
    const al = String(raw.al ?? raw.alliance ?? '').toUpperCase().charAt(0);
    rec.alliance = al === 'R' || al === 'B' ? al : '';
  }

  const d = (raw.d ?? raw.data ?? {}) as RawRecord;
  for (const f of fieldsFor(kind)) {
    const v = coerce(f, d[f.key]);
    if (v !== undefined) rec.data[f.key] = v;
  }

  if (!rec.id) rec.id = [kind, team, rec.match ?? 0, rec.scout, rec.ts].join('-');
  return rec;
}

/** Long form → short QR text. The forms call this to make a QR code. */
export function toWire(rec: ScoutRecord): string {
  const out: RawRecord = { v: GAME.formatVersion, k: rec.kind === 'match' ? 'm' : 'p', id: rec.id || makeId(), t: rec.team };
  if (rec.kind === 'match') {
    out.m = rec.match;
    if (rec.alliance) out.al = rec.alliance;
  }
  if (rec.scout) out.s = rec.scout;
  if (rec.event) out.ev = rec.event;
  out.ts = rec.ts || nowSeconds();
  if (rec.edited) out.e = rec.edited;
  const d: RawRecord = {};
  for (const f of fieldsFor(rec.kind)) {
    let v: unknown = rec.data[f.key];
    if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
    if (f.type === 'bool') v = v ? 1 : 0;
    d[f.key] = v;
  }
  out.d = d;
  if (rec.notes) out.c = rec.notes;
  return JSON.stringify(out);
}

/**
 * Read whatever came out of a QR code / paste box / backup file.
 * Accepts one record, an array of records, or a backup {records:[…]}.
 */
export function parsePayload(text: string): { records: ScoutRecord[]; errors: string[] } {
  const records: ScoutRecord[] = [];
  const errors: string[] = [];
  let json: unknown;
  try {
    json = JSON.parse(String(text).trim());
  } catch {
    return { records, errors: ["Not a scouting QR code (couldn't read it as data)"] };
  }
  const backup = json as { records?: unknown } | null;
  const list: unknown[] = Array.isArray(json) ? json : Array.isArray(backup?.records) ? backup.records : [json];
  for (const raw of list) {
    try {
      records.push(normalizeRecord(raw));
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  return { records, errors };
}

// ---------- scoring ----------

export function fieldPoints(field: Field, v: FieldValue | undefined): number {
  if (v === undefined) return 0;
  switch (field.type) {
    case 'bool':
      return v ? field.points ?? 0 : 0;
    case 'count':
      return (field.points ?? 0) * Number(v);
    case 'choice':
      return optionsOf(field).find((o) => o.value === v)?.points ?? 0;
    default:
      return 0;
  }
}

/** Points a match record is worth, split by phase, plus a total. */
export function matchPoints(rec: Pick<ScoutRecord, 'data'>): Points {
  const out = { auto: 0, teleop: 0, endgame: 0, total: 0 } as Points;
  for (const p of PHASES) out[p.key] = 0;
  for (const f of MATCH_FIELDS) {
    if (!f.phase) continue;
    const pts = fieldPoints(f, rec.data[f.key]);
    out[f.phase] += pts;
    out.total += pts;
  }
  return out;
}

export function formatValue(field: Field, v: FieldValue | undefined): string {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return '—';
  if (Array.isArray(v)) return v.join(', ');
  if (field.type === 'bool') return v ? 'Yes' : 'No';
  if (field.type === 'choice') return optionsOf(field).find((o) => o.value === v)?.label ?? String(v);
  if (field.type === 'rating') return `${v}/${field.max ?? 5}`;
  return String(v);
}

export function describe(r: ScoutRecord): string {
  const who = r.scout ? ` · ${r.scout}` : '';
  return r.kind === 'match' ? `Match ${r.match} · Team ${r.team}${who}` : `Pit · Team ${r.team}${who}`;
}

/** True when `incoming` is a newer edit of `existing` (same sheet, edited later). */
export function isNewerEdit(incoming: ScoutRecord, existing: ScoutRecord): boolean {
  return (incoming.edited ?? 0) > (existing.edited ?? 0);
}

export function shortTitle(r: ScoutRecord): string {
  return r.kind === 'match' ? `Match ${r.match} · Team ${r.team}` : `Pit · Team ${r.team}`;
}
