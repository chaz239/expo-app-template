import type { HoleScore } from './types';

export function sumRange(scores: readonly HoleScore[], from: number, to: number): number | null {
  let total = 0;
  for (let index = from; index < to; index += 1) {
    const score = scores[index];
    if (score === null || score === undefined) {
      return null;
    }
    total += score;
  }
  return total;
}

export type RowTotals = {
  out: number | null;
  in: number | null;
  gross: number | null;
};

export function rowTotals(scores: readonly HoleScore[], holes: number): RowTotals {
  if (holes <= 9) {
    const gross = sumRange(scores, 0, holes);
    return { out: gross, in: null, gross };
  }
  return {
    out: sumRange(scores, 0, 9),
    in: sumRange(scores, 9, holes),
    gross: sumRange(scores, 0, holes),
  };
}

export function parTotal(par: readonly number[]): number {
  return par.reduce((total, value) => total + value, 0);
}
