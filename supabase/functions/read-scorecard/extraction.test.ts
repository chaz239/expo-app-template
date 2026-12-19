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
