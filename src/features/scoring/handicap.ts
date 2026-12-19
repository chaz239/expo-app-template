import { parTotal } from './totals';
import type { Course, HoleScore } from './types';

const STANDARD_SLOPE = 113;
const NO_INDEX_MAX_OVER_PAR = 5;

function roundHalfAwayFromZero(value: number): number {
  const rounded = Math.round(Math.abs(value));
  return value < 0 ? -rounded : rounded;
}

function roundToTenth(value: number): number {
  return roundHalfAwayFromZero(value * 10) / 10;
}

export function courseHandicap(handicapIndex: number, course: Course): number | null {
  if (course.slope === null || course.courseRating === null) {
    return null;
  }
  const index = course.holes === 9 ? handicapIndex / 2 : handicapIndex;
  const raw =
    (index * course.slope) / STANDARD_SLOPE + (course.courseRating - parTotal(course.par));
  return roundHalfAwayFromZero(raw);
}

export function strokesReceived(handicap: number, strokeIndex: number, holes: number): number {
  if (handicap >= 0) {
    const base = Math.floor(handicap / holes);
    const extra = strokeIndex <= handicap % holes ? 1 : 0;
    return base + extra;
  }
  const given = -handicap;
  const base = Math.floor(given / holes);
  const extra = strokeIndex > holes - (given % holes) ? 1 : 0;
  const returned = base + extra;
  return returned === 0 ? 0 : -returned;
}

export function maximumHoleScore(
  par: number,
  strokeIndex: number,
  holes: number,
  handicap: number | null,
): number {
  if (handicap === null) {
    return par + NO_INDEX_MAX_OVER_PAR;
  }
  return par + 2 + strokesReceived(handicap, strokeIndex, holes);
}

export function adjustedGrossScore(
  scores: readonly HoleScore[],
  course: Course,
  handicap: number | null,
): number | null {
  let total = 0;
  for (let hole = 0; hole < course.holes; hole += 1) {
    const score = scores[hole];
    if (score === null || score === undefined) {
      return null;
    }
    const cap = maximumHoleScore(
      course.par[hole] ?? 4,
      course.strokeIndex[hole] ?? hole + 1,
      course.holes,
      handicap,
    );
    total += Math.min(score, cap);
  }
  return total;
}

export function scoreDifferential(
  adjustedGross: number,
  course: Course,
  playingConditions = 0,
): number | null {
  if (course.slope === null || course.courseRating === null) {
    return null;
  }
  const conditions = course.holes === 9 ? playingConditions * 0.5 : playingConditions;
  return roundToTenth(
    (STANDARD_SLOPE / course.slope) * (adjustedGross - course.courseRating - conditions),
  );
}
