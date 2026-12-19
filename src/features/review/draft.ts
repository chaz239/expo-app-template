import * as Crypto from 'expo-crypto';

import { matchPlayer, nameScore } from '@/features/scoring/names';
import type { CardRow, Course, HoleScore, Player } from '@/features/scoring/types';

const MAX_SCORE = 20;
const SUGGESTION_COUNT = 4;

export function withMatches(rows: readonly CardRow[], roster: readonly Player[]): CardRow[] {
  return rows.map((row) => {
    if (row.playerId !== null || row.nameAsRead.trim().length === 0) {
      return row;
    }
    const match = matchPlayer(row.nameAsRead, roster);
    return match ? { ...row, playerId: match.player.id } : row;
  });
}

export function parseScore(input: string): HoleScore {
  const digits = input.replaceAll(/\D/gu, '');
  if (digits.length === 0) {
    return null;
  }
  const value = Math.trunc(Number(digits));
  return value >= 1 && value <= MAX_SCORE ? value : null;
}

export function setScore(row: CardRow, hole: number, score: HoleScore): CardRow {
  return {
    ...row,
    scores: row.scores.map((value, index) => (index === hole ? score : value)),
    confidence: row.confidence.map((value, index) => (index === hole ? 1 : value)),
  };
}

export function blankRow(course: Course, position: number): CardRow {
  return {
    id: Crypto.randomUUID(),
    position,
    nameAsRead: '',
    nameConfidence: 1,
    playerId: null,
    scores: Array.from({ length: course.holes }, () => null),
    confidence: Array.from({ length: course.holes }, () => 1),
    cardOut: null,
    cardIn: null,
    cardTotal: null,
  };
}

export function suggestions(name: string, roster: readonly Player[]): Player[] {
  if (name.trim().length === 0) {
    return roster.slice(0, SUGGESTION_COUNT);
  }
  return roster
    .map((player) => ({ player, score: nameScore(name, player.name) }))
    .toSorted((left, right) => right.score - left.score)
    .slice(0, SUGGESTION_COUNT)
    .map((entry) => entry.player);
}

export function renumber(rows: readonly CardRow[]): CardRow[] {
  return rows.map((row, position) => ({ ...row, position }));
}
