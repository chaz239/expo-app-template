import type { CardRow, Course, Player } from './types';

const DEMO_NAMES = ['J. Alvarez', 'Pat Kim', 'Sam Okafor', 'R. Lindqvist'];

function seeded(seed: number): () => number {
  let state = seed % 2_147_483_647;
  if (state <= 0) {
    state += 2_147_483_646;
  }
  return () => {
    state = (state * 16_807) % 2_147_483_647;
    return (state - 1) / 2_147_483_646;
  };
}

function demoScore(par: number, roll: number): number {
  if (roll < 0.08) {
    return par - 1;
  }
  if (roll < 0.5) {
    return par;
  }
  if (roll < 0.85) {
    return par + 1;
  }
  return par + 2;
}

export function demoReading(
  course: Course,
  roster: readonly Player[],
  seed: number,
  idFor: (position: number) => string,
): CardRow[] {
  const random = seeded(seed);
  const names = roster.length >= 4 ? roster.map((player) => player.name) : DEMO_NAMES;
  const start = Math.floor(random() * names.length);
  const shakyRow = Math.floor(random() * 4);
  const shakyHole = Math.floor(random() * course.holes);
  return Array.from({ length: 4 }, (_, position) => {
    const scores = course.par.map((par) => demoScore(par, random()));
    const confidence = scores.map((_score, hole) =>
      position === shakyRow && hole === shakyHole ? 0.55 : 0.93 + random() * 0.07,
    );
    const total = scores.reduce((sum, value) => sum + value, 0);
    const out = scores.slice(0, 9).reduce((sum, value) => sum + value, 0);
    return {
      id: idFor(position),
      position,
      nameAsRead: names[(start + position) % names.length] ?? `Player ${position + 1}`,
      nameConfidence: 0.95,
      playerId: null,
      scores,
      confidence,
      cardOut: course.holes === 18 ? out : null,
      cardIn: course.holes === 18 ? total - out : null,
      cardTotal: total,
    };
  });
}
