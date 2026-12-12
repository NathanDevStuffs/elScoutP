/*
 * Dashboard — the website's dashboard.html: scan scouts' QR codes, then see
 * rankings, partner picks and pit sheets, and export everything.
 */
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { GAME } from '@/config/game';
import { PitDirectory, Partners, Tiles } from '@/features/dashboard/Analysis';
import { Rankings } from '@/features/dashboard/Rankings';
import { ScannerCard } from '@/features/dashboard/Scanner';
import { LaptopCard } from '@/features/dashboard/LaptopCard';
import { ExportsCard, ScanLogCard } from '@/features/dashboard/SideCards';
import { TeamSheet } from '@/features/dashboard/TeamSheet';
import { computeTeams } from '@/lib/stats';
import { useStore } from '@/state/store';
import { useTheme } from '@/state/theme';
import { Enter } from '@/ui/Enter';
import { Input } from '@/ui/Field';
import { Hero, Screen } from '@/ui/Screen';
import { T } from '@/ui/T';
import { radius } from '@/ui/tokens';

const TWO_COLUMNS = 900;

export default function DashboardScreen() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const { records, ourTeam, setOurTeam, saveFailed } = useStore();
  const [openTeam, setOpenTeam] = useState<number | null>(null);

  const teams = computeTeams(records);
  const us = Number(ourTeam) || 0;
  const wide = width >= TWO_COLUMNS;

  const matchCount = records.filter((r) => r.kind === 'match').length;
  const pitCount = records.length - matchCount;
  const subtitle = records.length
    ? `${matchCount} match · ${pitCount} pit record${pitCount === 1 ? '' : 's'} · ${GAME.season}`
    : `No records yet · ${GAME.season}`;

  const side = (
    <>
      <Enter i={3}>
        <ScannerCard />
      </Enter>
      <Enter i={4}>
        <ScanLogCard />
      </Enter>
      <Enter i={5}>
        <ExportsCard />
      </Enter>
      <Enter i={6}>
        <LaptopCard />
      </Enter>
    </>
  );

  const main = (
    <>
      <Enter i={wide ? 3 : 7}>
        <Partners teams={teams} ourTeam={us} onOpen={setOpenTeam} />
      </Enter>
      <Enter i={wide ? 4 : 8}>
        <Rankings teams={teams} ourTeam={us} onOpen={setOpenTeam} />
      </Enter>
      <Enter i={wide ? 5 : 9}>
        <PitDirectory teams={teams} onOpen={setOpenTeam} />
      </Enter>
    </>
  );

  return (
    <Screen wide>
      <Enter i={1}>
        <View
          style={{
            flexDirection: wide ? 'row' : 'column',
            alignItems: wide ? 'flex-end' : 'stretch',
            justifyContent: 'space-between',
            gap: 16,
          }}>
          <Hero title="Admin dashboard" sub={subtitle} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <T size={14} w={500} color="text2" nativeID="ourTeamLabel">
              Our team #
            </T>
            <Input
              mono
              value={ourTeam}
              onChangeText={setOurTeam}
              placeholder={String(GAME.teamNumber)}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={5}
              height={40}
              style={{ width: 104, fontSize: 15 }}
              accessibilityLabel="Our team number"
              accessibilityLabelledBy="ourTeamLabel"
            />
          </View>
        </View>
      </Enter>

      {saveFailed ? (
        <View style={{ padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.bad }}>
          <T size={13} color={c.bad}>
            Couldn&apos;t save to this phone&apos;s storage. Share a backup so nothing is lost.
          </T>
        </View>
      ) : null}

      <Enter i={2}>
        <Tiles teams={teams} records={records} columns={width >= 700 ? 4 : 2} />
      </Enter>

      {wide ? (
        <View style={{ flexDirection: 'row', gap: 24, alignItems: 'flex-start' }}>
          <View style={{ width: 380, gap: 16 }}>{side}</View>
          <View style={{ flex: 1, minWidth: 0, gap: 28 }}>{main}</View>
        </View>
      ) : (
        <>
          {side}
          {main}
        </>
      )}

      <TeamSheet team={openTeam} teams={teams} ourTeam={us} onClose={() => setOpenTeam(null)} />
    </Screen>
  );
}
