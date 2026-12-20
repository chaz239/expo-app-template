import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Icon } from '@/components/ui/icon';
import { content } from '@/constants/content';
import { colors, layout } from '@/constants/theme';
import { rowTotals } from '@/features/scoring/totals';
import type { CardRow, Course, HoleScore, Player } from '@/features/scoring/types';
import type { Issue, IssueKind } from '@/features/scoring/validation';

import { suggestions } from '../draft';
import { ScoreGrid } from './score-grid';
import type { CellTone } from './score-grid';

const DANGER_KINDS: ReadonlySet<IssueKind> = new Set(['missing-score', 'implausible-score']);

function cellTones(issues: readonly Issue[]): Map<number, CellTone> {
  const tones = new Map<number, CellTone>();
  for (const issue of issues) {
    if (issue.hole === undefined) {
      continue;
    }
    tones.set(issue.hole, DANGER_KINDS.has(issue.kind) ? 'danger' : 'warning');
  }
  return tones;
}

function rowLevelKinds(issues: readonly Issue[]): IssueKind[] {
  return [
    ...new Set(issues.filter((issue) => issue.hole === undefined).map((issue) => issue.kind)),
  ];
}

function Total({
  label,
  value,
  written,
}: {
  label: string;
  value: number | null;
  written: number | null;
}) {
  const differs = written !== null && value !== null && written !== value;
  return (
    <View style={styles.total}>
      <Text style={styles.totalLabel}>{label}</Text>
      <Text style={[styles.totalValue, differs && styles.totalDiffers]}>{value ?? '–'}</Text>
      {differs ? <Text style={styles.written}>{content.review.written(written)}</Text> : null}
    </View>
  );
}

export function RowEditor({
  row,
  course,
  roster,
  issues,
  editable,
  pickerOpen,
  onTogglePicker,
  onChangeName,
  onChangeScore,
  onPickPlayer,
  onAddToRoster,
  onRemove,
}: {
  row: CardRow;
  course: Course;
  roster: readonly Player[];
  issues: readonly Issue[];
  editable: boolean;
  pickerOpen: boolean;
  onTogglePicker: () => void;
  onChangeName: (name: string) => void;
  onChangeScore: (hole: number, score: HoleScore) => void;
  onPickPlayer: (playerId: string | null) => void;
  onAddToRoster: () => void;
  onRemove: () => void;
}) {
  const player = roster.find((item) => item.id === row.playerId);
  const totals = rowTotals(row.scores, course.holes);
  const displayName = player?.name ?? row.nameAsRead;
  const lowNameConfidence = row.nameConfidence < 0.8 && row.playerId === null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.nameBlock}>
          <Text style={styles.label}>{content.review.readAs}</Text>
          <TextInput
            value={row.nameAsRead}
            onChangeText={onChangeName}
            editable={editable}
            placeholder={content.review.newPlayerName}
            placeholderTextColor={colors.tertiaryText}
            accessibilityLabel={content.review.readAs}
            style={[styles.nameInput, lowNameConfidence && styles.nameUnsure]}
          />
        </View>
        {editable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={content.review.removeRow}
            onPress={onRemove}
            hitSlop={8}
            style={styles.remove}
          >
            <Icon name="trash" size={16} color={colors.secondaryText} />
          </Pressable>
        ) : null}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={content.review.pickPlayer}
        disabled={!editable}
        onPress={onTogglePicker}
        style={styles.playerRow}
      >
        <Icon
          name={
            player ? 'person.crop.circle.badge.checkmark' : 'person.crop.circle.badge.questionmark'
          }
          size={18}
          color={player ? colors.fairway : colors.warning}
        />
        <Text style={styles.playerText} numberOfLines={1}>
          {player ? player.name : content.review.unmatched}
        </Text>
        {editable ? (
          <Icon
            name={pickerOpen ? 'chevron.up' : 'chevron.down'}
            size={13}
            color={colors.secondaryText}
          />
        ) : null}
      </Pressable>

      {pickerOpen ? (
        <View style={styles.picker}>
          {roster.length === 0 ? (
            <Text style={styles.pickerEmpty}>{content.review.noRoster}</Text>
          ) : null}
          {suggestions(row.nameAsRead, roster).map((option) => (
            <Pressable
              key={option.id}
              accessibilityRole="button"
              onPress={() => onPickPlayer(option.id === row.playerId ? null : option.id)}
              style={styles.option}
            >
              <Text style={styles.optionText}>{option.name}</Text>
              {option.id === row.playerId ? (
                <Icon name="checkmark" size={14} color={colors.fairway} />
              ) : null}
            </Pressable>
          ))}
          {row.nameAsRead.trim().length > 0 ? (
            <Pressable accessibilityRole="button" onPress={onAddToRoster} style={styles.option}>
              <Icon name="plus.circle.fill" size={15} color={colors.accent} />
              <Text style={styles.addText}>
                {content.review.addToRoster(row.nameAsRead.trim())}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <ScoreGrid
        playerName={displayName}
        scores={row.scores}
        par={course.par}
        tones={cellTones(issues)}
        editable={editable}
        onChange={onChangeScore}
      />

      <View style={styles.totals}>
        {course.holes === 18 ? (
          <>
            <Total label={content.review.out} value={totals.out} written={row.cardOut} />
            <Total label={content.review.in} value={totals.in} written={row.cardIn} />
          </>
        ) : null}
        <Total label={content.review.total} value={totals.gross} written={row.cardTotal} />
      </View>

      {rowLevelKinds(issues).length > 0 ? (
        <View style={styles.issues}>
          {rowLevelKinds(issues).map((kind) => (
            <Badge
              key={kind}
              label={content.issues[kind]}
              tone={kind === 'missing-name' ? 'danger' : 'warning'}
              symbol="exclamationmark.triangle.fill"
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.white,
    borderRadius: layout.cardRadius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardStroke,
    padding: 14,
    gap: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
  },
  nameBlock: {
    flex: 1,
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  nameInput: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.ink,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.hairline,
  },
  nameUnsure: {
    borderBottomColor: colors.warning,
  },
  remove: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: colors.surfaceMuted,
  },
  playerText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
  },
  picker: {
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.cardStroke,
    overflow: 'hidden',
  },
  pickerEmpty: {
    padding: 12,
    fontSize: 14,
    color: colors.secondaryText,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.hairline,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    color: colors.ink,
  },
  addText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.accent,
  },
  totals: {
    flexDirection: 'row',
    gap: 10,
  },
  total: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: colors.cardFill,
  },
  totalLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
  totalValue: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  totalDiffers: {
    color: colors.warning,
  },
  written: {
    fontSize: 11,
    color: colors.warning,
  },
  issues: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
});
