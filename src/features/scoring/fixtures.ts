import { defaultPar, defaultStrokeIndex } from './course-defaults';
import type { CardRow, Course } from './types';

export const course18: Course = {
  id: 'course-1',
  name: 'Maple Moor',
  teeName: 'White',
  holes: 18,
  par: defaultPar(18),
  strokeIndex: defaultStrokeIndex(18),
  courseRating: 71.3,
  slope: 128,
};

export const course9: Course = {
  id: 'course-9',
  name: 'Maple Moor Executive',
  teeName: 'White',
  holes: 9,
  par: [4, 4, 3, 5, 4, 4, 3, 4, 5],
  strokeIndex: [4, 6, 9, 1, 5, 2, 8, 7, 3],
  courseRating: 35.6,
  slope: 124,
};

export function cardRow(overrides: Partial<CardRow> = {}): CardRow {
  const scores = overrides.scores ?? course18.par.map((par) => par + 1);
  return {
    id: 'row-1',
    position: 0,
    nameAsRead: 'Pat Kim',
    nameConfidence: 0.95,
    playerId: null,
    scores,
    confidence: scores.map(() => 0.99),
    cardOut: null,
    cardIn: null,
    cardTotal: null,
    ...overrides,
  };
}
