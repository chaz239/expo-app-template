import type { HoleCount } from './types';

const PAR_18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 4, 3, 5, 4, 4, 3, 4, 5];
const STROKE_INDEX_18 = [7, 11, 17, 1, 9, 3, 15, 13, 5, 8, 12, 18, 2, 10, 4, 16, 14, 6];
const STROKE_INDEX_9 = [4, 6, 9, 1, 5, 2, 8, 7, 3];

export function defaultPar(holes: HoleCount): number[] {
  return PAR_18.slice(0, holes);
}

export function defaultStrokeIndex(holes: HoleCount): number[] {
  return holes === 18 ? [...STROKE_INDEX_18] : [...STROKE_INDEX_9];
}

export function isStrokeIndexValid(strokeIndex: readonly number[], holes: number): boolean {
  if (strokeIndex.length !== holes) {
    return false;
  }
  const seen = new Set(strokeIndex);
  return seen.size === holes && strokeIndex.every((value) => value >= 1 && value <= holes);
}
