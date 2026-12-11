import type { Field } from '@/config/game';
import type { RecordData } from '@/lib/records';

/** Starting values: counters at 0, yes/no answers at their default (or No for match fields). */
export function initialData(fields: Field[], boolFallback?: boolean): RecordData {
  const d: RecordData = {};
  for (const f of fields) {
    if (f.type === 'count') d[f.key] = 0;
    if (f.type === 'bool') {
      const v = f.default ?? boolFallback;
      if (v !== undefined) d[f.key] = v;
    }
  }
  return d;
}

/** False when the field depends on another answer (e.g. Auto Capabilities needs "Has Autonomous? Yes"). */
export function isEnabled(f: Field, data: RecordData): boolean {
  return !f.enabledWhen || data[f.enabledWhen.key] === f.enabledWhen.equals;
}

/** What actually gets saved: switched-off fields dropped, "Other" replaced by what was typed. */
export function buildData(fields: Field[], data: RecordData, otherText: Record<string, string>): RecordData {
  const out: RecordData = {};
  for (const f of fields) {
    const v = data[f.key];
    if (v === undefined || !isEnabled(f, data)) continue;
    if (f.type === 'choice' && f.otherOption && v === f.otherOption) {
      const typed = (otherText[f.key] ?? '').trim();
      out[f.key] = typed || v;
      continue;
    }
    out[f.key] = v;
  }
  return out;
}

export const digitsOnly = (t: string, max: number) => t.replace(/\D/g, '').slice(0, max);
