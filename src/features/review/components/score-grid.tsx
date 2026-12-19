import { StyleSheet, Text, TextInput, View } from 'react-native';

import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import type { HoleScore } from '@/features/scoring/types';

import { parseScore } from '../draft';

export type CellTone = 'plain' | 'warning' | 'danger';

const NINE = 9;

function nines(holes: number): number[][] {
  const groups: number[][] = [];
  for (let start = 0; start < holes; start += NINE) {
    groups.push(
      Array.from({ length: Math.min(NINE, holes - start) }, (_, offset) => start + offset),
    );
  }
  return groups;
}

export function ScoreGrid({
  playerName,
  scores,
  par,
  tones,
  editable,
  onChange,
}: {
  playerName: string;
  scores: readonly HoleScore[];
  par: readonly number[];
  tones: ReadonlyMap<number, CellTone>;
  editable: boolean;
  onChange: (hole: number, score: HoleScore) => void;
}) {
  return (
    <View style={styles.root}>
      {nines(scores.length).map((group) => (
        <View key={group[0]} style={styles.nine}>
          <View style={styles.line}>
            {group.map((hole) => (
              <Text key={hole} style={styles.holeNumber}>
                {hole + 1}
              </Text>
            ))}
          </View>
          <View style={styles.line}>
            {group.map((hole) => (
              <Text key={hole} style={styles.par}>
                {par[hole] ?? ''}
              </Text>
            ))}
          </View>
          <View style={styles.line}>
            {group.map((hole) => {
              const score = scores[hole] ?? null;
              const tone = tones.get(hole) ?? 'plain';
              const display = score === null ? '' : String(score);
              return (
                <View key={hole} style={styles.cellWrap}>
                  <TextInput
                    value={display}
                    editable={editable}
                    onChangeText={(next) => onChange(hole, parseScore(next))}
                    keyboardType="number-pad"
                    maxLength={2}
                    selectTextOnFocus
                    accessibilityLabel={content.review.scoreA11y(playerName, hole + 1, display)}
                    style={[
                      styles.cell,
                      tone === 'warning' && styles.cellWarning,
                      tone === 'danger' && styles.cellDanger,
                    ]}
                  />
                </View>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 10,
  },
  nine: {
    gap: 4,
  },
  line: {
    flexDirection: 'row',
    gap: 4,
  },
  holeNumber: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: colors.secondaryText,
  },
  par: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    color: colors.tertiaryText,
  },
  cellWrap: {
    flex: 1,
    minWidth: 0,
  },
  cell: {
    alignSelf: 'stretch',
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.cardStroke,
    backgroundColor: colors.white,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
    padding: 0,
  },
  cellWarning: {
    backgroundColor: colors.warningSoft,
    borderColor: colors.warning,
  },
  cellDanger: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
  },
});
