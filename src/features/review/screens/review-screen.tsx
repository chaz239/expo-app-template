import { useLocalSearchParams, useNavigation, usePreventRemove, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { PrimaryCTA } from '@/components/ui/primary-cta';
import { ScreenHeader } from '@/components/ui/screen-header';
import { content } from '@/constants/content';
import { colors, layout } from '@/constants/theme';
import { useCardPhoto, useSavePlayer, useSaveReview } from '@/features/club/hooks/use-club';
import { ClubError } from '@/features/club/repository';
import { useEventContext } from '@/features/events/hooks/use-event-context';
import type { CardRow, Course, HoleScore, Player, Scorecard } from '@/features/scoring/types';
import { blocksConfirmation, countCorrections, validateCard } from '@/features/scoring/validation';
import { captureEvent } from '@/lib/analytics';

import { RowEditor } from '../components/row-editor';
import { blankRow, renumber, setScore, withMatches } from '../draft';

const PHOTO_HEIGHT = 280;
const MAX_ZOOM = 5;

function CardPhoto({ uri, missing }: { uri: string | null; missing: boolean }) {
  if (missing) {
    return (
      <View style={[styles.photo, styles.photoEmpty]}>
        <Icon name="photo" size={26} color={colors.tertiaryText} />
        <Text style={styles.photoNote}>{content.review.photoMissing}</Text>
      </View>
    );
  }
  if (!uri) {
    return (
      <View style={[styles.photo, styles.photoEmpty]}>
        <ActivityIndicator color={colors.fairway} />
        <Text style={styles.photoNote}>{content.review.photoLoading}</Text>
      </View>
    );
  }
  return (
    <ScrollView
      style={styles.photo}
      contentContainerStyle={styles.photoContent}
      maximumZoomScale={MAX_ZOOM}
      minimumZoomScale={1}
      centerContent
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
    >
      <Image
        source={{ uri }}
        style={styles.photoImage}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
    </ScrollView>
  );
}

function summaryText(blocked: boolean, flagged: number): string {
  if (blocked) {
    return content.review.blocking;
  }
  return flagged > 0 ? content.event.flagged(flagged) : content.review.allClear;
}

function ReviewBody({
  eventId,
  card,
  course,
  roster,
  finalized,
  organizationId,
}: {
  eventId: string;
  card: Scorecard;
  course: Course;
  roster: readonly Player[];
  finalized: boolean;
  organizationId: string;
}) {
  const { rows: originalRows, imagePath, status } = card;
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const photoUri = useCardPhoto(card);
  const saveReview = useSaveReview(eventId);
  const savePlayer = useSavePlayer(organizationId);
  const [draft, setDraft] = useState<CardRow[] | null>(null);
  const [openPicker, setOpenPicker] = useState<string | null>(null);
  const allowLeave = useRef(false);
  const rows = draft ?? withMatches(originalRows, roster);
  const editable = !finalized;
  const issues = validateCard(rows, course, roster.length > 0);
  const blocked = blocksConfirmation(issues) || rows.length === 0;
  const flagged = issues.filter((issue) => issue.hole !== undefined).length;

  usePreventRemove(draft !== null, ({ data }) => {
    if (allowLeave.current) {
      navigation.dispatch(data.action);
      return;
    }
    Alert.alert(content.review.unsavedTitle, content.review.unsavedBody, [
      { text: content.review.unsavedStay, style: 'cancel' },
      {
        text: content.review.unsavedLeave,
        style: 'destructive',
        onPress: () => navigation.dispatch(data.action),
      },
    ]);
  });

  const update = (rowId: string, change: (row: CardRow) => CardRow) => {
    setDraft(rows.map((row) => (row.id === rowId ? change(row) : row)));
  };

  const changeScore = (rowId: string, hole: number, score: HoleScore) => {
    update(rowId, (row) => setScore(row, hole, score));
  };

  const addToRoster = async (row: CardRow) => {
    try {
      const player = await savePlayer.mutateAsync({
        name: row.nameAsRead.trim(),
        ghinNumber: null,
        handicapIndex: null,
      });
      captureEvent('player_saved', { has_ghin: false, has_index: false });
      update(row.id, (current) => ({ ...current, playerId: player.id }));
      setOpenPicker(null);
    } catch {
      Alert.alert(content.common.genericErrorTitle, content.common.genericErrorBody);
    }
  };

  const removeRow = (rowId: string) => {
    setDraft(renumber(rows.filter((row) => row.id !== rowId)));
  };

  const save = async (confirm: boolean) => {
    const correctedCells = countCorrections(originalRows, rows);
    try {
      await saveReview.mutateAsync({ scorecardId: card.id, rows, correctedCells, confirm });
      captureEvent('card_reviewed', {
        rows: rows.length,
        corrected_cells: correctedCells,
        flagged,
        confirmed: confirm,
      });
      allowLeave.current = true;
      router.back();
    } catch (error) {
      const message =
        error instanceof ClubError && error.code === 'event-finalized'
          ? content.event.eventFinalized
          : content.common.genericErrorBody;
      Alert.alert(content.common.genericErrorTitle, message);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
      >
        <CardPhoto uri={photoUri} missing={imagePath === null} />
        {status === 'confirmed' ? (
          <Badge label={content.event.status.confirmed} tone="good" symbol="checkmark.seal.fill" />
        ) : null}
        <View style={styles.summary}>
          <Icon
            name={blocked ? 'exclamationmark.circle.fill' : 'checkmark.circle.fill'}
            size={16}
            color={blocked ? colors.danger : colors.fairway}
          />
          <Text style={styles.summaryText}>{summaryText(blocked, flagged)}</Text>
        </View>
        {rows.map((row) => (
          <RowEditor
            key={row.id}
            row={row}
            course={course}
            roster={roster}
            issues={issues.filter((issue) => issue.rowId === row.id)}
            editable={editable}
            pickerOpen={openPicker === row.id}
            onTogglePicker={() => setOpenPicker(openPicker === row.id ? null : row.id)}
            onChangeName={(name) => update(row.id, (current) => ({ ...current, nameAsRead: name }))}
            onChangeScore={(hole, score) => changeScore(row.id, hole, score)}
            onPickPlayer={(playerId) => {
              update(row.id, (current) => ({ ...current, playerId }));
              setOpenPicker(null);
            }}
            onAddToRoster={() => {
              void addToRoster(row);
            }}
            onRemove={() => removeRow(row.id)}
          />
        ))}
        {editable ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setDraft([...rows, blankRow(course, rows.length)])}
            style={styles.addRow}
          >
            <Icon name="plus" size={15} color={colors.accent} />
            <Text style={styles.addRowText}>{content.review.addRow}</Text>
          </Pressable>
        ) : null}
        {editable ? (
          <View style={styles.actions}>
            <PrimaryCTA
              title={content.review.confirm}
              enabled={!blocked && !saveReview.isPending}
              onPress={() => {
                void save(true);
              }}
            />
            <PrimaryCTA
              title={content.review.saveDraft}
              variant="ghost"
              enabled={!saveReview.isPending}
              onPress={() => {
                void save(false);
              }}
            />
          </View>
        ) : (
          <Text style={styles.finalized}>{content.event.finalizedNote}</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function ReviewScreen() {
  const { id, card: cardId } = useLocalSearchParams<{ id: string; card: string }>();
  const context = useEventContext(id);
  const card = context.scorecards.find((item) => item.id === cardId);
  const { course, organization, event } = context;

  return (
    <View style={styles.root}>
      <ScreenHeader title={content.review.title} showBack />
      {!card || !course || !organization || !event ? (
        <ActivityIndicator color={colors.fairway} style={styles.spinner} />
      ) : (
        <ReviewBody
          key={`${card.id}-${card.status}`}
          eventId={id}
          card={card}
          course={course}
          roster={context.players}
          finalized={event.status === 'finalized'}
          organizationId={organization.id}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.cardFill,
  },
  flex: {
    flex: 1,
  },
  spinner: {
    marginTop: 40,
  },
  content: {
    paddingHorizontal: 16,
    gap: 12,
  },
  photo: {
    height: PHOTO_HEIGHT,
    borderRadius: layout.cardRadius,
    backgroundColor: colors.ink,
  },
  photoContent: {
    flexGrow: 1,
  },
  photoImage: {
    width: '100%',
    height: PHOTO_HEIGHT,
  },
  photoEmpty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.surfaceMuted,
  },
  photoNote: {
    fontSize: 14,
    color: colors.secondaryText,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  summaryText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  addRowText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.accent,
  },
  actions: {
    gap: 10,
  },
  finalized: {
    fontSize: 14,
    color: colors.secondaryText,
    textAlign: 'center',
  },
});
