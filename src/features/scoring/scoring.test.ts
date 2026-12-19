import { describe, expect, test } from 'bun:test';

import { isStrokeIndexValid } from './course-defaults';
import { toCsv } from './csv';
import { demoReading } from './demo-reading';
import { buildExport } from './exports';
import { cardRow, course18, course9 } from './fixtures';
import {
  adjustedGrossScore,
  courseHandicap,
  maximumHoleScore,
  scoreDifferential,
  strokesReceived,
} from './handicap';
import { buildLeaderboard } from './leaderboard';
import { matchPlayer, nameScore, splitName } from './names';
import { parTotal, rowTotals } from './totals';
import type { Player } from './types';
import { blocksConfirmation, countCorrections, validateRow } from './validation';

const roster: Player[] = [
  { id: 'p1', name: 'Patricia Kim', ghinNumber: '1234567', handicapIndex: 12.4 },
  { id: 'p2', name: 'Sam Okafor', ghinNumber: null, handicapIndex: null },
  { id: 'p3', name: 'Jordan Alvarez', ghinNumber: '7654321', handicapIndex: 3.1 },
];

describe('totals', () => {
  test('sums out, in and gross for 18 holes', () => {
    const totals = rowTotals(course18.par, 18);
    expect(totals).toEqual({ out: 36, in: 36, gross: 72 });
    expect(parTotal(course18.par)).toBe(72);
  });

  test('returns null when a hole is missing', () => {
    const withGap: (number | null)[] = [...course18.par];
    withGap[12] = null;
    expect(rowTotals(withGap, 18)).toEqual({ out: 36, in: null, gross: null });
  });

  test('nine hole cards only have a gross', () => {
    expect(rowTotals([4, 4, 3, 5, 4, 4, 3, 4, 5], 9)).toEqual({ out: 36, in: null, gross: 36 });
  });
});

describe('world handicap system', () => {
  test('course handicap uses slope, rating and par', () => {
    expect(courseHandicap(12.4, course18)).toBe(13);
    expect(courseHandicap(0, course18)).toBe(-1);
  });

  test('course handicap is unknown without rating and slope', () => {
    expect(courseHandicap(10, { ...course18, slope: null })).toBeNull();
  });

  test('strokes are allocated by stroke index', () => {
    expect(strokesReceived(13, 13, 18)).toBe(1);
    expect(strokesReceived(13, 14, 18)).toBe(0);
    expect(strokesReceived(20, 2, 18)).toBe(2);
    expect(strokesReceived(20, 3, 18)).toBe(1);
    expect(strokesReceived(-2, 17, 18)).toBe(-1);
    expect(strokesReceived(-2, 16, 18)).toBe(0);
  });

  test('net double bogey caps each hole', () => {
    expect(maximumHoleScore(4, 1, 18, 13)).toBe(7);
    expect(maximumHoleScore(4, 18, 18, 13)).toBe(6);
    expect(maximumHoleScore(4, 1, 18, null)).toBe(9);
  });

  test('adjusted gross applies the cap and differential rounds to a tenth', () => {
    const scores = course18.par.map((par) => par + 1);
    scores[3] = 11;
    const adjusted = adjustedGrossScore(scores, course18, 13);
    expect(adjusted).toBe(90 - 6 + 8);
    expect(scoreDifferential(85, course18)).toBe(12.1);
  });

  test('nine hole course handicap uses half the index and the nine hole rating', () => {
    const nine = { ...course9, courseRating: 35.6, slope: 124 };
    expect(courseHandicap(12.4, nine)).toBe(6);
    expect(courseHandicap(1.3, nine)).toBe(0);
    expect(courseHandicap(25.1, nine)).toBe(13);
  });

  test('nine hole rounds produce the official nine hole differential', () => {
    const nine = { ...course9, courseRating: 35.6, slope: 124 };
    expect(scoreDifferential(44, nine)).toBe(7.7);
    expect(scoreDifferential(44, nine, 2)).toBe(6.7);
    expect(scoreDifferential(85, course18, 1)).toBe(11.2);
  });

  test('nine hole adjusted gross caps with the nine hole course handicap', () => {
    const nine = { ...course9, courseRating: 35.6, slope: 124 };
    const scores = nine.par.map((par) => par + 1);
    scores[0] = 12;
    expect(strokesReceived(6, 4, 9)).toBe(1);
    expect(adjustedGrossScore(scores, nine, courseHandicap(12.4, nine))).toBe(47);
  });

  test('without a rating there is no differential', () => {
    expect(scoreDifferential(40, { ...course18, slope: null })).toBeNull();
  });
});

describe('validation', () => {
  test('a clean row has no issues', () => {
    expect(validateRow(cardRow(), course18)).toEqual([]);
  });

  test('flags low confidence, missing and implausible holes', () => {
    const base = cardRow();
    const scores = [...base.scores];
    const confidence = [...base.confidence];
    confidence[2] = 0.4;
    scores[5] = null;
    scores[8] = 19;
    const issues = validateRow({ ...base, scores, confidence }, course18);
    expect(issues.map((issue) => [issue.kind, issue.hole])).toEqual([
      ['low-confidence', 2],
      ['missing-score', 5],
      ['implausible-score', 8],
    ]);
    expect(blocksConfirmation(issues)).toBe(true);
  });

  test('checks the totals written on the card', () => {
    const issues = validateRow(cardRow({ cardOut: 45, cardIn: 44, cardTotal: 91 }), course18);
    expect(issues.map((issue) => issue.kind)).toEqual(['in-mismatch', 'total-mismatch']);
    expect(blocksConfirmation(issues)).toBe(false);
  });

  test('requires a roster player when asked', () => {
    expect(validateRow(cardRow(), course18, true)[0]?.kind).toBe('unmatched-player');
    expect(validateRow(cardRow({ nameAsRead: ' ' }), course18)[0]?.kind).toBe('missing-name');
  });

  test('counts corrected cells', () => {
    const before = [cardRow()];
    const scores = [...before[0].scores];
    scores[0] = 9;
    scores[1] = 9;
    expect(countCorrections(before, [cardRow({ scores })])).toBe(2);
  });
});

describe('name matching', () => {
  test('matches initials, nicknames by spelling and reversed order', () => {
    expect(matchPlayer('P. Kim', roster)?.player.id).toBe('p1');
    expect(matchPlayer('Okafor, Sam', roster)?.player.id).toBe('p2');
    expect(matchPlayer('Jordon Alvarez', roster)?.player.id).toBe('p3');
  });

  test('refuses weak matches', () => {
    expect(matchPlayer('Chris Walsh', roster)).toBeNull();
    expect(nameScore('', 'Sam')).toBe(0);
  });

  test('refuses ambiguous matches', () => {
    const twins: Player[] = [
      { id: 'a', name: 'Sam Lee', ghinNumber: null, handicapIndex: null },
      { id: 'b', name: 'Sam Lea', ghinNumber: null, handicapIndex: null },
    ];
    expect(matchPlayer('Sam Lei', twins)).toBeNull();
  });
});

describe('leaderboard', () => {
  const entries = [
    { row: cardRow({ id: 'a', playerId: 'p1' }), cardOrder: 0, groupLabel: '8:00' },
    {
      row: cardRow({ id: 'b', playerId: 'p3', scores: course18.par.map((par) => par) }),
      cardOrder: 0,
      groupLabel: '8:00',
    },
    {
      row: cardRow({ id: 'c', playerId: null, nameAsRead: 'Guest' }),
      cardOrder: 1,
      groupLabel: null,
    },
  ];

  test('gross ranks with ties', () => {
    const lines = buildLeaderboard(entries, course18, roster, 'gross');
    expect(lines.map((line) => [line.name, line.gross, line.position])).toEqual([
      ['Jordan Alvarez', 72, '1'],
      ['Guest', 90, 'T2'],
      ['Patricia Kim', 90, 'T2'],
    ]);
  });

  test('net uses course handicap and leaves unknown handicaps unranked', () => {
    const lines = buildLeaderboard(entries, course18, roster, 'net');
    expect(lines.map((line) => [line.name, line.net, line.position])).toEqual([
      ['Jordan Alvarez', 69, '1'],
      ['Patricia Kim', 77, '2'],
      ['Guest', null, ''],
    ]);
  });
});

describe('exports', () => {
  const event = {
    id: 'e1',
    name: 'Tuesday Twilight #4',
    date: '2027-06-08',
    courseId: course18.id,
    status: 'open' as const,
    createdAt: '2027-06-08T20:00:00Z',
  };
  const entries = [
    { row: cardRow({ id: 'b', position: 1, playerId: 'p3' }), cardOrder: 0, groupLabel: '8:00' },
    { row: cardRow({ id: 'a', position: 0, playerId: 'p1' }), cardOrder: 0, groupLabel: '8:00' },
  ];

  test('csv escapes quotes, commas and formula prefixes', () => {
    expect(toCsv([['a,b', 'say "hi"', '=SUM(A1)', null, 3]])).toBe(
      '"a,b","say ""hi""",\'=SUM(A1),,3\r\n',
    );
  });

  test('hole by hole export keeps card order', () => {
    const file = buildExport('hole-by-hole', { event, course: course18, roster, entries });
    const lines = file.body.trim().split('\r\n');
    expect(file.filename).toBe('tuesday-twilight-4-2027-06-08-hole-by-hole.csv');
    expect(lines[0]?.startsWith('Player,GHIN,Date,Course,Tee,H1,')).toBe(true);
    expect(lines[1]?.startsWith('Patricia Kim,1234567,2027-06-08,Maple Moor,White,5,5,4,6')).toBe(
      true,
    );
    expect(lines[1]?.endsWith(',45,45,90')).toBe(true);
    expect(lines[2]?.startsWith('Jordan Alvarez')).toBe(true);
  });

  test('handicap posting export includes adjusted gross and differential', () => {
    const file = buildExport('handicap-posting', { event, course: course18, roster, entries });
    const [, first] = file.body.split('\r\n');
    expect(first).toBe(
      'Patricia Kim,1234567,2027-06-08,Maple Moor,White,18,71.3,128,12.4,13,90,90,16.5,18-hole',
    );
  });

  test('golf league tracker import has separate first and last names', () => {
    const file = buildExport('golf-league-tracker', { event, course: course18, roster, entries });
    const [header, first] = file.body.split('\r\n');
    expect(header?.startsWith('First Name,Last Name,Date,Course,Tee,Holes,H1,')).toBe(true);
    expect(header?.endsWith(',H18,Gross')).toBe(true);
    expect(first?.startsWith('Patricia,Kim,2027-06-08,Maple Moor,White,18,5,5,4,6')).toBe(true);
    expect(first?.endsWith(',90')).toBe(true);
  });

  test('names split for league imports', () => {
    expect(splitName('Patricia Kim')).toEqual({ first: 'Patricia', last: 'Kim' });
    expect(splitName('Kim, Patricia')).toEqual({ first: 'Patricia', last: 'Kim' });
    expect(splitName('Mary Ann  van Dyke')).toEqual({ first: 'Mary Ann van', last: 'Dyke' });
    expect(splitName('Sam Okafor Jr.')).toEqual({ first: 'Sam', last: 'Okafor Jr.' });
    expect(splitName('Cher')).toEqual({ first: 'Cher', last: '' });
  });

  test('enter scores sheet numbers cards and players', () => {
    const file = buildExport('enter-scores', { event, course: course18, roster, entries });
    expect(file.body.split('\r\n')[1]?.startsWith('1,8:00,1,Patricia Kim,5')).toBe(true);
  });
});

describe('course setup and demo', () => {
  test('stroke index must be a permutation', () => {
    expect(isStrokeIndexValid(course18.strokeIndex, 18)).toBe(true);
    expect(isStrokeIndexValid([1, 1, 2], 3)).toBe(false);
  });

  test('demo reading is deterministic and complete', () => {
    const first = demoReading(course18, [], 42, (position) => `r${position}`);
    const second = demoReading(course18, [], 42, (position) => `r${position}`);
    expect(first).toEqual(second);
    expect(first).toHaveLength(4);
    expect(first.every((row) => row.scores.length === 18)).toBe(true);
    expect(first.flatMap((row) => row.confidence).some((value) => value < 0.8)).toBe(true);
  });
});
