import { toCsv } from './csv';
import type { CsvCell } from './csv';
import { adjustedGrossScore, courseHandicap, scoreDifferential } from './handicap';
import type { ConfirmedEntry } from './leaderboard';
import { splitName } from './names';
import { rowTotals } from './totals';
import type { Course, GolfEvent, Player } from './types';

export type ExportFormat =
  | 'hole-by-hole'
  | 'golf-league-tracker'
  | 'enter-scores'
  | 'handicap-posting';

export type ExportInput = {
  event: GolfEvent;
  course: Course;
  roster: readonly Player[];
  entries: readonly ConfirmedEntry[];
};

export type ExportFile = {
  format: ExportFormat;
  filename: string;
  mimeType: string;
  body: string;
};

function playerOf(entry: ConfirmedEntry, roster: readonly Player[]): Player | null {
  const id = entry.row.playerId;
  return id ? (roster.find((player) => player.id === id) ?? null) : null;
}

function holeHeaders(holes: number): string[] {
  return Array.from({ length: holes }, (_, index) => `H${index + 1}`);
}

function slug(value: string): string {
  const cleaned = value
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/gu, '-')
    .replaceAll(/^-+|-+$/gu, '');
  return cleaned.length > 0 ? cleaned : 'event';
}

function ordered(entries: readonly ConfirmedEntry[]): ConfirmedEntry[] {
  return entries.toSorted(
    (left, right) => left.cardOrder - right.cardOrder || left.row.position - right.row.position,
  );
}

function holeByHole({ event, course, roster, entries }: ExportInput): string {
  const header: CsvCell[] = [
    'Player',
    'GHIN',
    'Date',
    'Course',
    'Tee',
    ...holeHeaders(course.holes),
    'Out',
    'In',
    'Gross',
  ];
  const rows = ordered(entries).map((entry) => {
    const player = playerOf(entry, roster);
    const totals = rowTotals(entry.row.scores, course.holes);
    return [
      player?.name ?? entry.row.nameAsRead,
      player?.ghinNumber ?? null,
      event.date,
      course.name,
      course.teeName,
      ...entry.row.scores.slice(0, course.holes),
      totals.out,
      totals.in,
      totals.gross,
    ];
  });
  return toCsv([header, ...rows]);
}

function golfLeagueTracker({ event, course, roster, entries }: ExportInput): string {
  const header: CsvCell[] = [
    'First Name',
    'Last Name',
    'Date',
    'Course',
    'Tee',
    'Holes',
    ...holeHeaders(course.holes),
    'Gross',
  ];
  const rows = ordered(entries).map((entry) => {
    const player = playerOf(entry, roster);
    const name = splitName(player?.name ?? entry.row.nameAsRead);
    return [
      name.first,
      name.last,
      event.date,
      course.name,
      course.teeName,
      course.holes,
      ...entry.row.scores.slice(0, course.holes),
      rowTotals(entry.row.scores, course.holes).gross,
    ];
  });
  return toCsv([header, ...rows]);
}

function enterScores({ course, roster, entries }: ExportInput): string {
  const header: CsvCell[] = [
    'Card',
    'Group',
    'Order',
    'Player',
    ...holeHeaders(course.holes),
    'Gross',
  ];
  const rows = ordered(entries).map((entry) => {
    const player = playerOf(entry, roster);
    return [
      entry.cardOrder + 1,
      entry.groupLabel,
      entry.row.position + 1,
      player?.name ?? entry.row.nameAsRead,
      ...entry.row.scores.slice(0, course.holes),
      rowTotals(entry.row.scores, course.holes).gross,
    ];
  });
  return toCsv([header, ...rows]);
}

function handicapPosting({ event, course, roster, entries }: ExportInput): string {
  const header: CsvCell[] = [
    'Player',
    'GHIN',
    'Date Played',
    'Course',
    'Tee',
    'Holes',
    'Course Rating',
    'Slope',
    'Handicap Index',
    'Course Handicap',
    'Gross',
    'Adjusted Gross',
    'Score Differential',
    'Differential Basis',
  ];
  const rows = ordered(entries).map((entry) => {
    const player = playerOf(entry, roster);
    const index = player?.handicapIndex ?? null;
    const handicap = index === null ? null : courseHandicap(index, course);
    const adjusted = adjustedGrossScore(entry.row.scores, course, handicap);
    return [
      player?.name ?? entry.row.nameAsRead,
      player?.ghinNumber ?? null,
      event.date,
      course.name,
      course.teeName,
      course.holes,
      course.courseRating,
      course.slope,
      index,
      handicap,
      rowTotals(entry.row.scores, course.holes).gross,
      adjusted,
      adjusted === null ? null : scoreDifferential(adjusted, course),
      course.holes === 9 ? '9-hole' : '18-hole',
    ];
  });
  return toCsv([header, ...rows]);
}

const builders: Record<ExportFormat, (input: ExportInput) => string> = {
  'hole-by-hole': holeByHole,
  'golf-league-tracker': golfLeagueTracker,
  'enter-scores': enterScores,
  'handicap-posting': handicapPosting,
};

export function buildExport(format: ExportFormat, input: ExportInput): ExportFile {
  return {
    format,
    filename: `${slug(input.event.name)}-${input.event.date}-${format}.csv`,
    mimeType: 'text/csv',
    body: builders[format](input),
  };
}
