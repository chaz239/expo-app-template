import type { Player } from './types';

const MATCH_THRESHOLD = 0.82;
const AMBIGUITY_MARGIN = 0.05;

export function normalizeName(value: string): string {
  return value
    .normalize('NFKD')
    .replaceAll(/[\u0300-\u036F]/gu, '')
    .toLowerCase()
    .replaceAll(/[^a-z0-9\s]/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim();
}

function reorder(value: string): string {
  const [last, first] = value.split(',');
  if (first === undefined) {
    return value;
  }
  return `${first} ${last}`;
}

function levenshtein(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (current[j - 1] ?? 0) + 1,
        (previous[j] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return previous[b.length] ?? Math.max(a.length, b.length);
}

function similarity(a: string, b: string): number {
  const longest = Math.max(a.length, b.length);
  if (longest === 0) {
    return 0;
  }
  return 1 - levenshtein(a, b) / longest;
}

function initialMatch(read: string[], known: string[]): boolean {
  const readLast = read.at(-1);
  const knownLast = known.at(-1);
  const [readFirst] = read;
  const [knownFirst] = known;
  if (!readLast || !knownLast || !readFirst || !knownFirst || read.length < 2) {
    return false;
  }
  return readLast === knownLast && knownFirst.startsWith(readFirst.replace('.', ''));
}

export function nameScore(read: string, known: string): number {
  const a = normalizeName(reorder(read));
  const b = normalizeName(reorder(known));
  if (a.length === 0 || b.length === 0) {
    return 0;
  }
  if (a === b) {
    return 1;
  }
  const aTokens = a.split(' ');
  const bTokens = b.split(' ');
  if (initialMatch(aTokens, bTokens)) {
    return 0.9;
  }
  const sortedA = aTokens.toSorted().join(' ');
  const sortedB = bTokens.toSorted().join(' ');
  return Math.max(similarity(a, b), similarity(sortedA, sortedB));
}

export type NameMatch = {
  player: Player;
  score: number;
};

export function matchPlayer(read: string, roster: readonly Player[]): NameMatch | null {
  const ranked = roster
    .map((player) => ({ player, score: nameScore(read, player.name) }))
    .toSorted((left, right) => right.score - left.score);
  const [best, runnerUp] = ranked;
  if (!best || best.score < MATCH_THRESHOLD) {
    return null;
  }
  if (runnerUp && best.score - runnerUp.score < AMBIGUITY_MARGIN) {
    return null;
  }
  return best;
}
