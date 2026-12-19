import { rowTotals } from './totals';
import type { CardRow, Course } from './types';

export const LOW_CONFIDENCE = 0.8;

const MIN_PLAUSIBLE = 1;
const MAX_OVER_PAR = 8;

export type IssueKind =
  | 'missing-score'
  | 'low-confidence'
  | 'implausible-score'
  | 'out-mismatch'
  | 'in-mismatch'
  | 'total-mismatch'
  | 'missing-name'
  | 'unmatched-player';

export type Issue = {
  kind: IssueKind;
  rowId: string;
  hole?: number;
};

function holeIssues(row: CardRow, course: Course): Issue[] {
  const issues: Issue[] = [];
  for (let hole = 0; hole < course.holes; hole += 1) {
    const score = row.scores[hole];
    if (score === null || score === undefined) {
      issues.push({ kind: 'missing-score', rowId: row.id, hole });
      continue;
    }
    const par = course.par[hole] ?? 4;
    if (score < MIN_PLAUSIBLE || score > par + MAX_OVER_PAR) {
      issues.push({ kind: 'implausible-score', rowId: row.id, hole });
      continue;
    }
    if ((row.confidence[hole] ?? 0) < LOW_CONFIDENCE) {
      issues.push({ kind: 'low-confidence', rowId: row.id, hole });
    }
  }
  return issues;
}

function mismatch(written: number | null, computed: number | null): boolean {
  return written !== null && computed !== null && written !== computed;
}

function totalIssues(row: CardRow, course: Course): Issue[] {
  const totals = rowTotals(row.scores, course.holes);
  const issues: Issue[] = [];
  if (course.holes === 18) {
    if (mismatch(row.cardOut, totals.out)) {
      issues.push({ kind: 'out-mismatch', rowId: row.id });
    }
    if (mismatch(row.cardIn, totals.in)) {
      issues.push({ kind: 'in-mismatch', rowId: row.id });
    }
  }
  if (mismatch(row.cardTotal, totals.gross)) {
    issues.push({ kind: 'total-mismatch', rowId: row.id });
  }
  return issues;
}

function nameIssues(row: CardRow, requirePlayer: boolean): Issue[] {
  if (row.nameAsRead.trim().length === 0) {
    return [{ kind: 'missing-name', rowId: row.id }];
  }
  if (requirePlayer && row.playerId === null) {
    return [{ kind: 'unmatched-player', rowId: row.id }];
  }
  return [];
}

export function validateRow(row: CardRow, course: Course, requirePlayer = false): Issue[] {
  return [
    ...nameIssues(row, requirePlayer),
    ...holeIssues(row, course),
    ...totalIssues(row, course),
  ];
}

export function validateCard(
  rows: readonly CardRow[],
  course: Course,
  requirePlayer = false,
): Issue[] {
  return rows.flatMap((row) => validateRow(row, course, requirePlayer));
}

const BLOCKING: ReadonlySet<IssueKind> = new Set([
  'missing-score',
  'implausible-score',
  'missing-name',
]);

export function blocksConfirmation(issues: readonly Issue[]): boolean {
  return issues.some((issue) => BLOCKING.has(issue.kind));
}

export function countCorrections(before: readonly CardRow[], after: readonly CardRow[]): number {
  const original = new Map(before.map((row) => [row.id, row]));
  let changed = 0;
  for (const row of after) {
    const previous = original.get(row.id);
    if (!previous) {
      changed += row.scores.length;
      continue;
    }
    for (const [hole, score] of row.scores.entries()) {
      if (previous.scores[hole] !== score) {
        changed += 1;
      }
    }
  }
  return changed;
}
