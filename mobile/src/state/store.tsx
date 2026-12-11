/*
 * Everything the app keeps on this device:
 *  - the scout's name (Setup)
 *  - the QR queue: pit/match sheets saved on this phone, waiting to be scanned
 *  - the next match number for the Match form (last saved match + 1)
 *  - the dashboard: records scanned in from other phones
 */
import { createContext, use, useEffect, useRef, useState, type ReactNode } from 'react';

import { GAME } from '@/config/game';
import { describe, isNewerEdit, makeId, normalizeRecord, nowSeconds, parsePayload, toWire, type ScoutRecord } from '@/lib/records';
import { isSample } from '@/lib/sample';
import { KEYS, readJSON, writeJSON } from '@/lib/storage';

export type QueueItem = {
  id: string;
  record: ScoutRecord;
  /** The exact text inside the QR code. */
  wire: string;
  createdAt: number;
  /** When it was marked as scanned (ms), or null if still waiting. */
  scannedAt: number | null;
};

export type LogStatus = 'ok' | 'dup' | 'bad';
export type LogEntry = { id: string; status: LogStatus; text: string; at: number };

export type ImportResult = {
  added: number;
  /** Records already here that came in again with a newer edit, and were replaced. */
  updated: number;
  dupes: number;
  errors: number;
  outcome: LogStatus;
  lastAdded?: ScoutRecord;
  lastUpdated?: ScoutRecord;
  firstError?: string;
};

type Store = {
  hydrated: boolean;

  scoutName: string;
  setScoutName: (name: string) => void;

  queue: QueueItem[];
  /** Match number the Match form starts on. */
  nextMatch: number;
  setNextMatch: (n: number) => void;
  addToQueue: (rec: ScoutRecord) => QueueItem;
  /** Replace a queued sheet with an edited copy. It goes back to "waiting" so it gets scanned again. */
  updateQueued: (rec: ScoutRecord) => QueueItem | null;
  setScanned: (id: string, scanned: boolean) => void;
  removeFromQueue: (id: string) => void;
  clearScanned: () => void;

  records: ScoutRecord[];
  ourTeam: string;
  setOurTeam: (team: string) => void;
  /** Import QR text / pasted text / a backup file. `log: false` skips per-record log lines. */
  importText: (text: string, opts?: { log?: boolean }) => ImportResult;
  deleteRecord: (id: string) => void;
  removeSamples: () => void;
  clearAll: () => void;
  saveFailed: boolean;

  scanLog: LogEntry[];
  addLog: (status: LogStatus, text: string) => void;
};

const StoreContext = createContext<Store | null>(null);

type SavedDashboard = { records?: unknown[]; ourTeam?: string } | null;

function cleanRecords(list: unknown): ScoutRecord[] {
  if (!Array.isArray(list)) return [];
  const out: ScoutRecord[] = [];
  for (const raw of list) {
    try {
      out.push(normalizeRecord(raw));
    } catch {
      /* skip anything unreadable */
    }
  }
  return out;
}

function cleanQueue(list: unknown): QueueItem[] {
  if (!Array.isArray(list)) return [];
  const out: QueueItem[] = [];
  for (const raw of list as Partial<QueueItem>[]) {
    try {
      const record = normalizeRecord(raw.record);
      out.push({
        id: record.id,
        record,
        wire: typeof raw.wire === 'string' ? raw.wire : toWire(record),
        createdAt: Number(raw.createdAt) || Date.now(),
        scannedAt: raw.scannedAt ? Number(raw.scannedAt) : null,
      });
    } catch {
      /* skip */
    }
  }
  return out;
}

const cleanMatch = (n: unknown) => {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) && v >= 1 && v < 1000 ? v : 1;
};

const entry = (status: LogStatus, text: string): LogEntry => ({ id: makeId(), status, text, at: Date.now() });

export function StoreProvider({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [scoutName, setScoutNameState] = useState('');
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [nextMatch, setNextMatchState] = useState(1);
  const [records, setRecordsState] = useState<ScoutRecord[]>([]);
  const [ourTeam, setOurTeamState] = useState(String(GAME.teamNumber));
  const [scanLog, setScanLog] = useState<LogEntry[]>([]);
  const [saveFailed, setSaveFailed] = useState(false);

  // Scans can arrive faster than React re-renders, so de-duplicate against a ref.
  const recordsRef = useRef<ScoutRecord[]>([]);

  useEffect(() => {
    let alive = true;
    Promise.all([
      readJSON<string>(KEYS.scoutName, ''),
      readJSON<unknown>(KEYS.queue, []),
      readJSON<SavedDashboard>(KEYS.dashboard, null),
      readJSON<unknown>(KEYS.nextMatch, 1),
    ]).then(([name, savedQueue, dash, savedNext]) => {
      if (!alive) return;
      const saved = cleanRecords(dash?.records);
      recordsRef.current = saved;
      setScoutNameState(typeof name === 'string' ? name : '');
      setQueue(cleanQueue(savedQueue));
      setNextMatchState(cleanMatch(savedNext));
      setRecordsState(saved);
      if (dash && typeof dash.ourTeam === 'string') setOurTeamState(dash.ourTeam);
      setHydrated(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (hydrated) writeJSON(KEYS.queue, queue);
  }, [hydrated, queue]);

  useEffect(() => {
    if (!hydrated) return;
    writeJSON(KEYS.dashboard, { records, ourTeam }).then((ok) => setSaveFailed(!ok));
  }, [hydrated, records, ourTeam]);

  const setRecords = (next: ScoutRecord[]) => {
    recordsRef.current = next;
    setRecordsState(next);
  };

  const addLog = (status: LogStatus, text: string) => {
    setScanLog((prev) => [entry(status, text), ...prev].slice(0, 50));
  };

  const store: Store = {
    hydrated,

    scoutName,
    setScoutName: (name) => {
      const clean = name.trim().slice(0, 40);
      setScoutNameState(clean);
      writeJSON(KEYS.scoutName, clean);
    },

    queue,
    nextMatch,
    setNextMatch: (n) => {
      const v = cleanMatch(n);
      setNextMatchState(v);
      writeJSON(KEYS.nextMatch, v);
    },
    addToQueue: (rec) => {
      const record = { ...rec, id: rec.id || makeId() };
      const item: QueueItem = { id: record.id, record, wire: toWire(record), createdAt: Date.now(), scannedAt: null };
      setQueue((prev) => [item, ...prev.filter((q) => q.id !== item.id)]);
      return item;
    },
    updateQueued: (rec) => {
      const old = queue.find((q) => q.id === rec.id);
      if (!old) return null;
      const record: ScoutRecord = { ...rec, edited: Math.max(nowSeconds(), (old.record.edited ?? 0) + 1) };
      const item: QueueItem = { ...old, record, wire: toWire(record), scannedAt: null };
      setQueue((prev) => prev.map((q) => (q.id === item.id ? item : q)));
      return item;
    },
    setScanned: (id, scanned) => {
      setQueue((prev) => prev.map((q) => (q.id === id ? { ...q, scannedAt: scanned ? Date.now() : null } : q)));
    },
    removeFromQueue: (id) => setQueue((prev) => prev.filter((q) => q.id !== id)),
    clearScanned: () => setQueue((prev) => prev.filter((q) => !q.scannedAt)),

    records,
    ourTeam,
    setOurTeam: (team) => setOurTeamState(team.replace(/\D/g, '').slice(0, 5)),
    importText: (text, { log = true } = {}) => {
      const { records: incoming, errors } = parsePayload(text);
      // id → record. A sheet edited in the QR Queue keeps its id, so a newer edit replaces the old copy.
      const known = new Map(recordsRef.current.map((r) => [r.id, r]));
      const added: ScoutRecord[] = [];
      const updated: ScoutRecord[] = [];
      const lines: LogEntry[] = [];
      let dupes = 0;

      for (const r of incoming) {
        const have = known.get(r.id);
        if (have) {
          if (isNewerEdit(r, have)) {
            known.set(r.id, r);
            updated.push(r);
            if (log) lines.push(entry('ok', `Updated: ${describe(r)}`));
          } else {
            dupes++;
            if (log) lines.push(entry('dup', `Already have: ${describe(r)}`));
          }
          continue;
        }
        known.set(r.id, r);
        added.push(r);
        if (log) lines.push(entry('ok', describe(r)));
      }
      for (const e of errors) lines.push(entry('bad', e));

      if (added.length || updated.length) {
        const swap = new Map(updated.map((r) => [r.id, r]));
        setRecords([...recordsRef.current.map((r) => swap.get(r.id) ?? r), ...added]);
      }
      if (lines.length) setScanLog((prev) => [...lines.reverse(), ...prev].slice(0, 50));

      return {
        added: added.length,
        updated: updated.length,
        dupes,
        errors: errors.length,
        outcome: added.length || updated.length ? 'ok' : errors.length ? 'bad' : 'dup',
        lastAdded: added[added.length - 1],
        lastUpdated: updated[updated.length - 1],
        firstError: errors[0],
      };
    },
    deleteRecord: (id) => setRecords(recordsRef.current.filter((r) => r.id !== id)),
    removeSamples: () => setRecords(recordsRef.current.filter((r) => !isSample(r))),
    clearAll: () => setRecords([]),
    saveFailed,

    scanLog,
    addLog,
  };

  return <StoreContext value={store}>{children}</StoreContext>;
}

export function useStore(): Store {
  const s = use(StoreContext);
  if (!s) throw new Error('useStore must be used inside <StoreProvider>');
  return s;
}
