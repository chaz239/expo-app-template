import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/empty-state';
import { ListCard } from '@/components/ui/list-card';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { ScreenHeader } from '@/components/ui/screen-header';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { content } from '@/constants/content';
import { colors, layout } from '@/constants/theme';
import { useSetEventStatus } from '@/features/club/hooks/use-club';
import { useEventContext } from '@/features/events/hooks/use-event-context';
import { buildExport } from '@/features/scoring/exports';
import type { ExportFormat } from '@/features/scoring/exports';
import { buildLeaderboard } from '@/features/scoring/leaderboard';
import type { ConfirmedEntry } from '@/features/scoring/leaderboard';
import type { Scorecard, ScoringSoftware } from '@/features/scoring/types';
import { captureEvent } from '@/lib/analytics';

import { shareExport } from '../share';

type Mode = 'gross' | 'net';

const FORMATS: readonly ExportFormat[] = [
  'hole-by-hole',
  'golf-league-tracker',
  'enter-scores',
  'handicap-posting',
];

function formatsFor(software: ScoringSoftware): ExportFormat[] {
  const preferred: ExportFormat | null =
    software === 'golf-league-tracker' ? 'golf-league-tracker' : null;
  return preferred
    ? [preferred, ...FORMATS.filter((format) => format !== preferred)]
    : [...FORMATS];
}

function confirmedEntries(scorecards: readonly Scorecard[]): ConfirmedEntry[] {
  return scorecards.flatMap((card, cardOrder) =>
    card.status === 'confirmed'
      ? card.rows.map((row) => ({ row, cardOrder, groupLabel: card.groupLabel }))
      : [],
  );
}

export default function ResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const context = useEventContext(id);
  const { organization, event, course, players, scorecards } = context;
  const setStatus = useSetEventStatus(organization, event);
  const [mode, setMode] = useState<Mode>('gross');

  if (context.isLoading || !event || !course || !organization) {
    return (
      <View style={styles.root}>
        <ScreenHeader title={content.results.title} showBack />
        <ActivityIndicator color={colors.fairway} style={styles.spinner} />
      </View>
    );
  }

  const entries = confirmedEntries(scorecards);
  const pending = scorecards.filter((card) => card.status !== 'confirmed').length;
  const lines = buildLeaderboard(entries, course, players, mode);
  const finalized = event.status === 'finalized';

  const share = async (format: ExportFormat) => {
    const file = buildExport(format, { event, course, roster: players, entries });
    try {
      const shared = await shareExport(file);
      if (!shared) {
        Alert.alert(content.common.genericErrorTitle, content.results.shareFailed);
        return;
      }
      captureEvent('export_shared', { format, rows: entries.length });
    } catch {
      Alert.alert(content.common.genericErrorTitle, content.common.genericErrorBody);
    }
  };

  const finalize = () => {
    Alert.alert(
      content.results.finalizeTitle,
      organization.retainCardPhotos
        ? content.results.finalizeBodyKeep
        : content.results.finalizeBodyDelete,
      [
        { text: content.common.cancel, style: 'cancel' },
        {
          text: content.results.finalizeAction,
          onPress: () => {
            void (async () => {
              try {
                await setStatus.mutateAsync(true);
                captureEvent('event_finalized', {
                  cards: scorecards.length,
                  players: entries.length,
                });
              } catch {
                Alert.alert(content.common.genericErrorTitle, content.common.genericErrorBody);
              }
            })();
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <ScreenHeader title={content.results.title} showBack />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}>
        <Text style={styles.eventName}>{event.name}</Text>
        {pending > 0 ? (
          <Text style={styles.pending}>{content.results.pending(pending)}</Text>
        ) : null}
        <SegmentedControl
          options={[
            { value: 'gross', label: content.results.gross },
            { value: 'net', label: content.results.net },
          ]}
          value={mode}
          onChange={setMode}
        />
        {lines.length === 0 ? (
          <EmptyState
            symbol="list.number"
            title={content.results.emptyTitle}
            body={content.results.emptyBody}
          />
        ) : (
          <View style={styles.board}>
            {lines.map((line) => (
              <View key={line.key} style={styles.line}>
                <Text style={styles.position}>{line.position}</Text>
                <View style={styles.lineName}>
                  <Text style={styles.name} numberOfLines={1}>
                    {line.name}
                  </Text>
                  {line.courseHandicap === null ? null : (
                    <Text style={styles.handicap}>
                      {content.results.courseHandicap(line.courseHandicap)}
                    </Text>
                  )}
                </View>
                <Text style={styles.score}>{mode === 'net' ? (line.net ?? '–') : line.gross}</Text>
              </View>
            ))}
          </View>
        )}
        {entries.length > 0 ? (
          <>
            <Text style={styles.section}>{content.results.exportTitle}</Text>
            {formatsFor(organization.scoringSoftware).map((format) => (
              <ListCard
                key={format}
                title={content.results.formats[format].title}
                subtitle={content.results.formats[format].body}
                symbol={content.results.formats[format].symbol}
                symbolTint={colors.fairway}
                onPress={() => {
                  void share(format);
                }}
              />
            ))}
            <Text style={styles.note}>{content.results.postingNote}</Text>
            {finalized ? null : (
              <PrimaryCTA
                title={content.results.finalize}
                variant="secondary"
                enabled={!setStatus.isPending}
                onPress={finalize}
              />
            )}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.cardFill,
  },
  spinner: {
    marginTop: 40,
  },
  content: {
    paddingHorizontal: 20,
    gap: 12,
  },
  eventName: {
    fontSize: 15,
    color: colors.secondaryText,
  },
  pending: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.warning,
  },
  board: {
    backgroundColor: colors.white,
    borderRadius: layout.cardRadius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardStroke,
    overflow: 'hidden',
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  position: {
    width: 34,
    fontSize: 15,
    fontWeight: '700',
    color: colors.secondaryText,
    fontVariant: ['tabular-nums'],
  },
  lineName: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.ink,
  },
  handicap: {
    fontSize: 12,
    color: colors.secondaryText,
  },
  score: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  section: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
    marginTop: 12,
  },
  note: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.secondaryText,
  },
});
