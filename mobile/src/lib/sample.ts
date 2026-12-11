/* Practice data, so the team can try the dashboard before a real event. */
import { GAME, MATCH_FIELDS, PIT_FIELDS } from '@/config/game';
import { normalizeRecord, optionsOf, type RecordData, type ScoutRecord } from '@/lib/records';

export const isSample = (r: ScoutRecord) => String(r.id).startsWith('sample-');

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

const TEXT: Record<string, string[]> = {
  name: ['BioBots', 'Hive Mind', 'Pollinators', 'Stinger Squad', 'Gearbees', 'Honeycomb Heroes', 'Nectar Ninjas'],
  intake: ['Active roller', 'Compliant wheels', 'Claw', 'Belted intake'],
  hive: ['Linear slide + bucket', 'Arm + wrist', 'Cascade lift', 'Single-stage arm'],
  strat: ['Cycle Hive', 'Pollen & Garden', 'Support', 'Defense when needed'],
};

export function makeSampleRecords(): ScoutRecord[] {
  const teams = [GAME.teamNumber, 4042, 7236, 8565, 11115, 12345, 14270, 16236, 18172, 19234, 21229, 23511];
  const skill = Object.fromEntries(teams.map((t) => [t, 0.35 + Math.random() * 0.75]));
  const scouts = ['Ava', 'Ben', 'Chloe', 'Dev', 'Eli', 'Fatima'];
  const notesPool = ['Fast cycles', 'Struggled with intake', 'Great driver', 'Tipped over once', 'Solid auto', '', '', ''];
  const out: ScoutRecord[] = [];
  const start = Math.floor(Date.now() / 1000) - 6 * 3600;

  for (let match = 1; match <= 16; match++) {
    const playing = [...teams].sort(() => Math.random() - 0.5).slice(0, 4);
    playing.forEach((team, i) => {
      const k = skill[team] * (0.75 + Math.random() * 0.5);
      const d: RecordData = {};
      for (const f of MATCH_FIELDS) {
        if (f.type === 'bool') {
          d[f.key] = f.phase ? Math.random() < 0.3 + k * 0.6 : f.key === 'brk' ? Math.random() < 0.08 : Math.random() < 0.2;
        } else if (f.type === 'count') {
          d[f.key] = Math.max(0, Math.round(k * (f.phase === 'auto' ? 3 : 10) + (Math.random() - 0.5) * 3));
        } else if (f.type === 'rating') {
          d[f.key] = Math.min(f.max ?? 5, Math.max(1, Math.round(1 + k * 3.2 + (Math.random() - 0.5))));
        } else if (f.type === 'choice') {
          const opts = optionsOf(f);
          d[f.key] = opts[Math.min(opts.length - 1, Math.floor(k * opts.length * (0.6 + Math.random() * 0.6)))].value;
        }
      }
      out.push(
        normalizeRecord({
          id: `sample-m${match}-${team}`,
          kind: 'match',
          team,
          match,
          alliance: i < 2 ? 'R' : 'B',
          scout: pick(scouts),
          ts: start + match * 420,
          data: d,
          notes: pick(notesPool),
        }),
      );
    });
  }

  for (const team of teams.filter(() => Math.random() < 0.7)) {
    const d: RecordData = {};
    for (const f of PIT_FIELDS) {
      if (f.type === 'choice') d[f.key] = pick(optionsOf(f).slice(0, 3)).value;
      else if (f.type === 'multi') {
        const opts = optionsOf(f).filter((o) => !f.exclusive?.includes(o.value));
        d[f.key] = opts.filter(() => Math.random() < 0.5).map((o) => o.value);
      } else if (f.type === 'rating') d[f.key] = 2 + Math.floor(Math.random() * 4);
      else if (f.type === 'bool') d[f.key] = Math.random() < 0.85;
      else if (f.type === 'text') d[f.key] = pick(TEXT[f.key] ?? ['—']);
    }
    out.push(normalizeRecord({ id: `sample-p-${team}`, kind: 'pit', team, scout: pick(scouts), ts: start, data: d }));
  }
  return out;
}
