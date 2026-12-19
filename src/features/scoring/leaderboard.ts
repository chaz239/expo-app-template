import { courseHandicap } from './handicap';
import { rowTotals } from './totals';
import type { CardRow, Course, Player } from './types';

export type ConfirmedEntry = {
  row: CardRow;
  cardOrder: number;
  groupLabel: string | null;
};

export type LeaderboardLine = {
  key: string;
  name: string;
  player: Player | null;
  gross: number;
  courseHandicap: number | null;
  net: number | null;
  position: string;
};

function displayName(row: CardRow, player: Player | null): string {
  return player?.name ?? row.nameAsRead;
}

function positions(values: readonly number[]): string[] {
  return values.map((value) => {
    const rank = values.filter((other) => other < value).length + 1;
    const tied = values.filter((other) => other === value).length > 1;
    return tied ? `T${rank}` : `${rank}`;
  });
}

export function buildLeaderboard(
  entries: readonly ConfirmedEntry[],
  course: Course,
  roster: readonly Player[],
  mode: 'gross' | 'net',
): LeaderboardLine[] {
  const byId = new Map(roster.map((player) => [player.id, player]));
  const lines = entries.flatMap((entry) => {
    const { gross } = rowTotals(entry.row.scores, course.holes);
    if (gross === null) {
      return [];
    }
    const player = entry.row.playerId ? (byId.get(entry.row.playerId) ?? null) : null;
    const handicap =
      player?.handicapIndex === null || player?.handicapIndex === undefined
        ? null
        : courseHandicap(player.handicapIndex, course);
    return [
      {
        key: entry.row.id,
        name: displayName(entry.row, player),
        player,
        gross,
        courseHandicap: handicap,
        net: handicap === null ? null : gross - handicap,
      },
    ];
  });
  const sortValue = (line: (typeof lines)[number]): number =>
    mode === 'net' ? (line.net ?? Number.POSITIVE_INFINITY) : line.gross;
  const sorted = lines.toSorted(
    (left, right) => sortValue(left) - sortValue(right) || left.name.localeCompare(right.name),
  );
  const ranks = positions(sorted.map(sortValue));
  return sorted.map((line, index) => ({
    ...line,
    position: Number.isFinite(sortValue(line)) ? (ranks[index] ?? '') : '',
  }));
}
