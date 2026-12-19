import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/badge';
import type { BadgeTone } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { ListCard } from '@/components/ui/list-card';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { HeaderButton, ScreenHeader } from '@/components/ui/screen-header';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { submitPhotos, useIntake } from '@/features/capture/intake';
import {
  useDeleteEvent,
  useDeleteScorecard,
  useReadScorecard,
  useSetEventStatus,
} from '@/features/club/hooks/use-club';
import { ClubError } from '@/features/club/repository';
import type { Course, Player, Scorecard, ScorecardStatus } from '@/features/scoring/types';
import { validateCard } from '@/features/scoring/validation';
import { runInBackground } from '@/lib/tasks';

import { formatEventDate } from '../format';
import { useEventContext } from '../hooks/use-event-context';

const LIBRARY_LIMIT = 40;

const statusTone: Record<ScorecardStatus, BadgeTone> = {
  uploaded: 'neutral',
  reading: 'info',
  needs_review: 'warning',
  confirmed: 'good',
  failed: 'danger',
};

function rowNames(card: Scorecard, players: readonly Player[]): string {
  const byId = new Map(players.map((player) => [player.id, player.name]));
  return card.rows
    .flatMap((row) => {
      const name = row.playerId ? (byId.get(row.playerId) ?? row.nameAsRead) : row.nameAsRead;
      return name.length > 0 ? [name] : [];
    })
    .join(', ');
}

function cardSubtitle(card: Scorecard, course: Course | undefined, players: readonly Player[]) {
  if (card.rows.length === 0) {
    return card.error ?? content.event.status[card.status];
  }
  const names = rowNames(card, players);
  if (card.status !== 'needs_review' || !course) {
    return names;
  }
  const flagged = validateCard(card.rows, course).filter(
    (issue) => issue.hole !== undefined,
  ).length;
  return flagged > 0 ? `${content.event.flagged(flagged)} · ${names}` : names;
}

function menuStyle(label: string): 'cancel' | 'destructive' | 'default' {
  if (label === content.common.cancel) {
    return 'cancel';
  }
  return label === content.event.deleteEvent ? 'destructive' : 'default';
}

function confirmDestructive(title: string, body: string, action: string, onConfirm: () => void) {
  Alert.alert(title, body, [
    { text: content.common.cancel, style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const context = useEventContext(id);
  const { organization, event, course, players, scorecards } = context;
  const jobs = useIntake((state) => state.jobs);
  const pending = jobs.filter(
    (job) => job.eventId === id && (job.stage === 'queued' || job.stage === 'uploading'),
  ).length;
  const failedUploads = jobs.filter(
    (job) => job.eventId === id && job.stage === 'failed' && job.cardId === null,
  ).length;
  const clearFinished = useIntake((state) => state.clearFinished);
  const readCard = useReadScorecard(id);
  const deleteCard = useDeleteScorecard(id);
  const deleteEvent = useDeleteEvent(organization?.id);
  const setStatus = useSetEventStatus(organization, event);
  const finalized = event?.status === 'finalized';
  const toReview = scorecards.filter((card) => card.status === 'needs_review').length;

  const retry = async (card: Scorecard) => {
    try {
      await readCard.mutateAsync(card.id);
    } catch (error) {
      if (error instanceof ClubError && error.code === 'limit-reached') {
        Alert.alert(content.common.genericErrorTitle, content.event.limitReached);
      }
    }
  };

  const removeCard = (card: Scorecard) => {
    confirmDestructive(
      content.event.deleteCardTitle,
      content.event.deleteCardBody,
      content.common.delete,
      () => {
        void runInBackground(deleteCard.mutateAsync(card));
      },
    );
  };

  const openCard = (card: Scorecard) => {
    if (card.status === 'needs_review' || card.status === 'confirmed') {
      router.push({ pathname: '/event/[id]/card/[card]', params: { id, card: card.id } });
      return;
    }
    if (card.status === 'reading' || finalized) {
      return;
    }
    Alert.alert(content.event.status[card.status], card.error ?? undefined, [
      { text: content.common.cancel, style: 'cancel' },
      { text: content.event.deleteCard, style: 'destructive', onPress: () => removeCard(card) },
      {
        text: content.event.retryRead,
        onPress: () => {
          void retry(card);
        },
      },
    ]);
  };

  const importPhotos = async () => {
    if (!organization) {
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: LIBRARY_LIMIT,
      quality: 1,
    });
    if (result.canceled) {
      return;
    }
    submitPhotos(
      organization.id,
      id,
      result.assets.map((asset) => ({ id: Crypto.randomUUID(), uri: asset.uri })),
      'library',
    );
  };

  const removeEvent = () => {
    confirmDestructive(
      content.event.deleteEventTitle,
      content.event.deleteEventBody,
      content.common.delete,
      () => {
        void (async () => {
          await runInBackground(deleteEvent.mutateAsync(id));
          router.back();
        })();
      },
    );
  };

  const openMenu = () => {
    const options = [
      ...(finalized ? [content.event.reopen] : []),
      content.event.deleteEvent,
      content.common.cancel,
    ];
    const handle = (index: number) => {
      const choice = options[index];
      if (choice === content.event.reopen) {
        void runInBackground(setStatus.mutateAsync(false));
      }
      if (choice === content.event.deleteEvent) {
        removeEvent();
      }
    };
    Alert.alert(
      event?.name ?? '',
      undefined,
      options.map((label, index) => ({
        text: label,
        style: menuStyle(label),
        onPress: () => handle(index),
      })),
    );
  };

  if (context.isLoading || !event) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="" showBack />
        <ActivityIndicator color={colors.fairway} style={styles.spinner} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <ScreenHeader
        title={event.name}
        showBack
        trailing={<HeaderButton symbol="ellipsis" label={content.common.edit} onPress={openMenu} />}
      />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        refreshControl={
          <RefreshControl
            refreshing={context.isRefetching}
            onRefresh={() => {
              void runInBackground(context.refetchScorecards());
            }}
          />
        }
      >
        <Text style={styles.meta}>
          {`${formatEventDate(event.date)} · ${course?.name ?? ''}${course?.teeName ? ` · ${course.teeName}` : ''}`}
        </Text>
        {finalized ? (
          <Text style={styles.note}>{content.event.finalizedNote}</Text>
        ) : (
          <View style={styles.actions}>
            <PrimaryCTA
              title={content.event.scan}
              onPress={() => router.push({ pathname: '/event/[id]/capture', params: { id } })}
            />
            <PrimaryCTA
              title={content.event.import}
              variant="ghost"
              onPress={() => {
                void importPhotos();
              }}
            />
          </View>
        )}
        {scorecards.length > 0 ? (
          <PrimaryCTA
            title={
              toReview > 0
                ? `${content.event.results} · ${content.events.toReview(toReview)}`
                : content.event.results
            }
            variant="secondary"
            onPress={() => router.push({ pathname: '/event/[id]/results', params: { id } })}
          />
        ) : null}
        <View style={styles.sectionRow}>
          <Text style={styles.section}>{content.event.cardsTitle}</Text>
          {pending > 0 ? (
            <Badge label={content.event.queue(pending)} tone="info" symbol="arrow.up.circle.fill" />
          ) : null}
        </View>
        {failedUploads > 0 ? (
          <View style={styles.failed}>
            <Icon name="exclamationmark.triangle.fill" size={16} color={colors.danger} />
            <Text style={styles.failedText}>{content.event.uploadFailed(failedUploads)}</Text>
            <Pressable accessibilityRole="button" onPress={() => clearFinished(id)} hitSlop={8}>
              <Text style={styles.dismiss}>{content.event.dismiss}</Text>
            </Pressable>
          </View>
        ) : null}
        {scorecards.length === 0 && pending === 0 ? (
          <EmptyState
            symbol="camera.viewfinder"
            title={content.event.emptyTitle}
            body={content.event.emptyBody}
          />
        ) : null}
        {scorecards.map((card, index) => (
          <ListCard
            key={card.id}
            title={
              card.groupLabel
                ? `${content.event.card(index + 1)} · ${card.groupLabel}`
                : content.event.card(index + 1)
            }
            subtitle={cardSubtitle(card, course, players)}
            symbol={card.status === 'confirmed' ? 'checkmark.seal.fill' : 'doc.text.viewfinder'}
            symbolTint={card.status === 'confirmed' ? colors.fairway : colors.inkSoft}
            trailing={
              card.status === 'reading' ? (
                <ActivityIndicator color={colors.accent} />
              ) : (
                <Badge label={content.event.status[card.status]} tone={statusTone[card.status]} />
              )
            }
            onPress={() => openCard(card)}
          />
        ))}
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
  meta: {
    fontSize: 15,
    color: colors.secondaryText,
    marginBottom: 4,
  },
  note: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.secondaryText,
  },
  actions: {
    gap: 10,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  failed: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    backgroundColor: colors.dangerSoft,
  },
  failedText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 19,
    color: colors.ink,
  },
  dismiss: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
  },
  section: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
  },
});
