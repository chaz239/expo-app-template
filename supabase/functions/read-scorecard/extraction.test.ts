import { assertEquals } from 'jsr:@std/assert@1';

import { buildPrompt, parseExtraction } from './extraction.ts';

function holes(values: (number | null)[], confidence = 0.95) {
  return values.map((strokes, index) => ({ hole: index + 1, strokes, confidence }));
}

Deno.test('keeps player rows, orders holes and drops empty rows', () => {
  const parsed = parseExtraction(
    {
      group_label: ' 8:10 ',
      attested: true,
      players: [
        {
          name: 'Pat Kim',
          name_confidence: 0.9,
          holes: [...holes([5, 4, 3, 6, 5, 4, 3, 5, 6])].reverse(),
          out_total: null,
          in_total: null,
          total: 41,
        },
        { name: 'Empty', name_confidence: 0.2, holes: holes(Array(9).fill(null)), total: null },
      ],
    },
    9,
  );
  assertEquals(parsed.groupLabel, '8:10');
  assertEquals(parsed.attested, true);
  assertEquals(parsed.rows.length, 1);
  assertEquals(parsed.rows[0].scores, [5, 4, 3, 6, 5, 4, 3, 5, 6]);
  assertEquals(parsed.rows[0].total, 41);
  assertEquals(parsed.rows[0].out, null);
});

Deno.test('rejects impossible strokes and clamps confidence', () => {
  const parsed = parseExtraction(
    {
      players: [
        {
          name: 'Sam',
          name_confidence: 4,
          holes: [
            { hole: 1, strokes: 0, confidence: 0.9 },
            { hole: 2, strokes: 25, confidence: 0.9 },
            { hole: 3, strokes: 4.5, confidence: 0.9 },
            { hole: 4, strokes: 4, confidence: -1 },
          ],
          out_total: 'x',
          in_total: null,
          total: null,
        },
      ],
    },
    18,
  );
  const row = parsed.rows[0];
  assertEquals(row.scores.slice(0, 5), [null, null, null, 4, null]);
  assertEquals(row.confidence.slice(0, 4), [0, 0, 0, 0]);
  assertEquals(row.scores.length, 18);
  assertEquals(row.nameConfidence, 1);
  assertEquals(row.out, null);
});

Deno.test('tolerates garbage', () => {
  assertEquals(parseExtraction('nope', 18).rows, []);
  assertEquals(parseExtraction({ players: [1, null, 'a'] }, 18).rows, []);
});

Deno.test('prompt carries course, par and roster hints', () => {
  const prompt = buildPrompt({
    holes: 9,
    par: [4, 4, 3, 5, 4, 4, 3, 4, 5],
    courseName: 'Sprain Lake',
    roster: ['Pat Kim', 'Sam Okafor'],
  });
  assertEquals(prompt.includes('Sprain Lake'), true);
  assertEquals(prompt.includes('4, 4, 3, 5'), true);
  assertEquals(prompt.includes('Pat Kim; Sam Okafor'), true);
});

const PAR_18 = [4, 4, 3, 5, 4, 4, 3, 4, 5, 4, 3, 4, 5, 4, 4, 3, 4, 5];
const FRONT = [5, 4, 3, 6, 5, 4, 3, 5, 6];
const BACK = [4, 3, 5, 6, 5, 4, 3, 5, 5];

function player(name: string, values: (number | null)[], extra: Record<string, unknown> = {}) {
  return { name, name_confidence: 0.9, holes: holes(values), ...extra };
}

Deno.test('illegible handwriting stays empty with no confidence instead of a guess', () => {
  const smudged = holes([5, null, 3, 6, 5, 4, 3, 5, 6]);
  smudged[3].confidence = 0.35;
  const parsed = parseExtraction(
    { players: [{ name: 'P. Kim?', name_confidence: 0.3, holes: smudged, total: null }] },
    9,
  );
  const [row] = parsed.rows;
  assertEquals(row.scores[1], null);
  assertEquals(row.confidence[1], 0);
  assertEquals(row.confidence[3], 0.35);
  assertEquals(row.nameConfidence, 0.3);
});

Deno.test('missing holes are kept as gaps and do not shift later holes', () => {
  const parsed = parseExtraction(
    {
      players: [
        {
          name: 'Sam Ortiz',
          name_confidence: 0.9,
          holes: [
            { hole: 1, strokes: 5, confidence: 0.9 },
            { hole: 2, strokes: 4, confidence: 0.9 },
            { hole: 4, strokes: 6, confidence: 0.9 },
            { hole: 9, strokes: 6, confidence: 0.9 },
          ],
          total: null,
        },
      ],
    },
    9,
  );
  assertEquals(parsed.rows[0].scores, [5, 4, null, 6, null, null, null, null, 6]);
});

Deno.test('a written total that disagrees with the holes flags the least certain hole', () => {
  const values = holes(FRONT);
  values[6].confidence = 0.82;
  const parsed = parseExtraction(
    { players: [{ name: 'Pat Kim', name_confidence: 0.9, holes: values, total: 43 }] },
    9,
  );
  const { confidence } = parsed.rows[0];
  assertEquals(confidence[6], 0.5);
  assertEquals(
    confidence.filter((value) => value < 0.8).length,
    1,
    'only one hole is sent back for review',
  );
});

Deno.test('matching totals leave confidence untouched', () => {
  const parsed = parseExtraction(
    {
      players: [player('Pat Kim', [...FRONT, ...BACK], { out_total: 41, in_total: 40, total: 81 })],
    },
    18,
    PAR_18,
  );
  assertEquals(
    parsed.rows[0].confidence.every((value) => value === 0.95),
    true,
  );
});

Deno.test('an 18-hole card checks the front and back nine separately', () => {
  const parsed = parseExtraction(
    {
      players: [player('Pat Kim', [...FRONT, ...BACK], { out_total: 41, in_total: 41, total: 82 })],
    },
    18,
    PAR_18,
  );
  const doubtful = parsed.rows[0].confidence.flatMap((value, index) =>
    value < 0.8 ? [index] : [],
  );
  assertEquals(doubtful.length, 1);
  assertEquals(doubtful[0] >= 9, true, 'the flagged hole is on the back nine');
});

Deno.test('totals are not checked while holes are missing', () => {
  const parsed = parseExtraction(
    { players: [player('Pat Kim', [5, 4, null, 6, 5, 4, 3, 5, 6], { total: 99 })] },
    9,
  );
  assertEquals(parsed.rows[0].confidence.filter((value) => value === 0.5).length, 0);
});

Deno.test('scores far over par or an ace on a long hole are doubted', () => {
  const parsed = parseExtraction(
    { players: [player('Pat Kim', [11, 4, 3, 1, 5, 4, 3, 5, 6], { total: null })] },
    9,
    PAR_18.slice(0, 9),
  );
  const { confidence } = parsed.rows[0];
  assertEquals(confidence[0], 0.5);
  assertEquals(confidence[3], 0.5);
  assertEquals(confidence[2], 0.95, 'an ace on a par 3 is believable');
});

Deno.test('multiple players are read in order, each with their own totals', () => {
  const parsed = parseExtraction(
    {
      group_label: 'Group 3',
      attested: false,
      players: [
        player('Pat Kim', FRONT, { total: 41 }),
        player('Sam Ortiz', [4, 4, 3, 5, 4, 4, 3, 4, 5], { total: 36 }),
        player('Lee Chen', [6, 5, 4, 7, 6, 5, 4, 6, 7], { total: 51 }),
        player('Ana Ruiz', [5, 5, 3, 5, 5, 4, 4, 4, 5], { total: 40 }),
      ],
    },
    9,
  );
  assertEquals(
    parsed.rows.map((row) => row.name),
    ['Pat Kim', 'Sam Ortiz', 'Lee Chen', 'Ana Ruiz'],
  );
  assertEquals(
    parsed.rows.map((row) => row.total),
    [41, 36, 51, 40],
  );
  assertEquals(
    parsed.rows[3].confidence.some((value) => value < 0.8),
    false,
  );
  assertEquals(parsed.attested, false);
});

Deno.test('no more than eight player rows are kept', () => {
  const players = Array.from({ length: 11 }, (_, index) => player(`Player ${index}`, FRONT));
  assertEquals(parseExtraction({ players }, 9).rows.length, 8);
});
