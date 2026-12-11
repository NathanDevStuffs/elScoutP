/* Scan log + "Exports & storage" — the rest of the website's left column. */
import { useState } from 'react';
import { View } from 'react-native';

import { GAME } from '@/config/game';
import { SectionHead } from '@/features/dashboard/parts';
import { useImport } from '@/features/dashboard/useImport';
import { confirmAsync } from '@/lib/confirm';
import { buildRows, stamp, toCsv, toTsv, type ExportKind } from '@/lib/csv';
import { copyText, pickTextFile, shareTextFile } from '@/lib/files';
import { isSample, makeSampleRecords } from '@/lib/sample';
import { clockTime } from '@/lib/time';
import { useStore } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Button } from '@/ui/Buttons';
import { Card } from '@/ui/Card';
import { T } from '@/ui/T';
import { useToast } from '@/ui/Toast';

const LOG_SHOWN = 8;

export function ScanLogCard() {
  const { c } = useTheme();
  const { scanLog } = useStore();
  const [all, setAll] = useState(false);
  const shown = all ? scanLog : scanLog.slice(0, LOG_SHOWN);
  const dot = { ok: c.ok, dup: c.warn, bad: c.bad };
  const said = { ok: 'Added', dup: 'Duplicate', bad: 'Error' };

  return (
    <Card>
      <SectionHead
        title="Scan log"
        right={
          <T size={12} color="text3">
            this session
          </T>
        }
      />
      {!scanLog.length ? (
        <T size={14} color="text2">
          Nothing scanned yet.
        </T>
      ) : (
        <View style={{ gap: 8 }}>
          {shown.map((e) => (
            <View
              key={e.id}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
              accessible
              accessibilityLabel={`${e.text.startsWith('Updated:') ? '' : `${said[e.status]}: `}${e.text}, ${clockTime(e.at)}`}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot[e.status] }} />
              <T size={13} style={{ flex: 1 }} numberOfLines={2}>
                {e.text}
              </T>
              <T size={12} mono color="text3">
                {clockTime(e.at)}
              </T>
            </View>
          ))}
          {scanLog.length > LOG_SHOWN ? (
            <Button
              label={all ? 'Show less' : `Show all ${scanLog.length}`}
              size="sm"
              style={{ alignSelf: 'flex-start' }}
              onPress={() => setAll(!all)}
            />
          ) : null}
        </View>
      )}
    </Card>
  );
}

const EXPORTS: { kind: ExportKind; label: string }[] = [
  { kind: 'teams', label: 'Team summary' },
  { kind: 'matches', label: 'Match records' },
  { kind: 'pits', label: 'Pit records' },
];

export function ExportsCard() {
  const { c } = useTheme();
  const toast = useToast();
  const importText = useImport();
  const { records, addLog, removeSamples, clearAll } = useStore();
  const hasSample = records.some(isSample);

  const shareCsv = async (kind: ExportKind) => {
    const out = await shareTextFile(`scouting-${kind}-${stamp()}.csv`, toCsv(buildRows(kind, records)), 'text/csv');
    if (out === 'copied') toast('Sharing isn’t available here, so the CSV was copied instead', 'ok');
    if (out === 'failed') toast('Couldn’t make that file', 'bad');
  };

  const copyTsv = async (kind: ExportKind) => {
    toast((await copyText(toTsv(buildRows(kind, records)))) ? 'Copied — paste into a spreadsheet' : 'Copy failed', 'ok');
  };

  const backup = async () => {
    const data = { app: `scout${GAME.teamNumber}`, season: GAME.season, exported: new Date().toISOString(), records };
    const out = await shareTextFile(`scouting-backup-${stamp()}.json`, JSON.stringify(data, null, 1), 'application/json');
    if (out === 'copied') toast('Sharing isn’t available here, so the backup was copied instead', 'ok');
    if (out === 'failed') toast('Couldn’t make the backup file', 'bad');
  };

  const merge = async () => {
    let text: string | null;
    try {
      text = await pickTextFile();
    } catch {
      return toast('Couldn’t open that file', 'bad');
    }
    if (text === null) return;
    const res = importText(text, { quiet: true });
    if (!res.added && !res.updated && !res.dupes) return toast('That file isn’t a scouting backup', 'bad');
    const upd = res.updated ? `, ${res.updated} updated` : '';
    addLog(
      res.added || res.updated ? 'ok' : 'dup',
      `Backup: ${res.added} added${upd}, ${res.dupes} already here${res.errors ? `, ${res.errors} unreadable` : ''}`,
    );
    toast(`Merged backup: ${res.added} new record${res.added === 1 ? '' : 's'}${upd}`, res.added || res.updated ? 'ok' : 'warn');
  };

  const toggleSample = () => {
    if (hasSample) {
      removeSamples();
      toast('Sample data removed');
    } else {
      const res = importText(JSON.stringify(makeSampleRecords()), { quiet: true });
      toast(`Loaded ${res.added} sample records`, 'ok');
    }
  };

  const clear = async () => {
    if (!records.length) return toast('Nothing to clear');
    const ok = await confirmAsync(
      'Clear all collected data?',
      `Delete all ${records.length} records from this device?\n\nSave a backup first if you might need them.`,
      'Delete all',
    );
    if (!ok) return;
    clearAll();
    toast('All data cleared', 'warn');
  };

  return (
    <Card>
      <SectionHead title="Exports & storage" />
      <View style={{ borderRadius: 14, borderWidth: 1, borderColor: c.border, overflow: 'hidden' }}>
        {EXPORTS.map((e, i) => (
          <View
            key={e.kind}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              paddingHorizontal: 12,
              paddingVertical: 8,
              backgroundColor: c.surface2,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: c.border,
            }}>
            <T size={14} w={500} style={{ flexShrink: 1 }}>
              {e.label}
            </T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Button label="CSV" size="sm" variant="accent" accessibilityLabel={`${e.label} as CSV`} onPress={() => shareCsv(e.kind)} />
              <Button label="Copy" size="sm" accessibilityLabel={`Copy ${e.label}`} onPress={() => copyTsv(e.kind)} />
            </View>
          </View>
        ))}
      </View>
      <T size={12} color="text3">
        “Copy” pastes straight into Google Sheets or Excel.
      </T>
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Share backup" style={{ flex: 1 }} onPress={backup} />
          <Button label="Merge backup" style={{ flex: 1 }} onPress={merge} />
        </View>
        <Button label={hasSample ? 'Remove sample data' : 'Load sample data'} block onPress={toggleSample} />
        <Button label="Clear all collected data" variant="danger" block onPress={clear} />
      </View>
    </Card>
  );
}
