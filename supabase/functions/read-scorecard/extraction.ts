export type ExtractedRow = {
  name: string;
  nameConfidence: number;
  scores: (number | null)[];
  confidence: number[];
  out: number | null;
  in: number | null;
  total: number | null;
};

export type Extraction = {
  groupLabel: string | null;
  attested: boolean | null;
  rows: ExtractedRow[];
};

type PromptContext = {
  holes: number;
  par: number[];
  courseName: string;
  roster: string[];
};

const MAX_ROWS = 8;
const MAX_STROKES = 20;
const DOUBTFUL = 0.5;
const MAX_OVER_PAR = 6;

export const extractionSchema = {
  type: 'OBJECT',
  properties: {
    group_label: {
      type: 'STRING',
      nullable: true,
      description: 'Tee time, starting hole or group number written on the card, if any.',
    },
    attested: {
      type: 'BOOLEAN',
      nullable: true,
      description:
        'True when both a player signature and a marker or attester signature are present.',
    },
    players: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING', description: 'Player name exactly as handwritten.' },
          name_confidence: { type: 'NUMBER' },
          holes: {
            type: 'ARRAY',
            description: 'One entry per hole in order, starting at hole 1.',
            items: {
              type: 'OBJECT',
              properties: {
                hole: { type: 'INTEGER' },
                strokes: { type: 'INTEGER', nullable: true },
                confidence: { type: 'NUMBER' },
              },
              required: ['hole', 'strokes', 'confidence'],
            },
          },
          out_total: { type: 'INTEGER', nullable: true },
          in_total: { type: 'INTEGER', nullable: true },
          total: { type: 'INTEGER', nullable: true },
        },
        required: ['name', 'name_confidence', 'holes', 'out_total', 'in_total', 'total'],
      },
    },
  },
  required: ['group_label', 'attested', 'players'],
};

export function buildPrompt(context: PromptContext): string {
  const roster =
    context.roster.length > 0
      ? `Players who may appear on this card (use the exact spelling when the handwriting clearly matches one, otherwise copy the handwriting): ${context.roster.join('; ')}.`
      : '';
  return [
    'You are reading a photographed, handwritten golf scorecard that players signed after a round.',
    `Course: ${context.courseName}. The round is ${context.holes} holes. Par by hole: ${context.par.join(', ')}.`,
    'Return one entry in "players" for each player row that has scores written in it, top to bottom. Skip empty rows and rows for par, handicap, yardage or stroke index.',
    `For each player return exactly ${context.holes} hole entries, hole 1 first. Read only the gross strokes written for that hole. Ignore dots, slashes or circles that mark handicap strokes, and ignore net scores, match play marks (+, -, W, L, H) and points.`,
    'If a box is blank, crossed out without a replacement, or unreadable, set strokes to null. If a number was overwritten, read the final number.',
    'confidence is your probability from 0 to 1 that strokes is exactly right. Use values below 0.8 whenever the digit is ambiguous (1 and 7, 4 and 9, 3 and 8, 5 and 6) or the box is smudged.',
    'out_total, in_total and total are the totals the players wrote on the card, not totals you computed. Use null when a total is not written. For 9-hole cards put the written total in total and use null for out_total and in_total.',
    roster,
    'Some cards list players in columns instead of rows; still return one entry per player.',
    'Do not invent players, holes or scores.',
  ]
    .filter((line) => line.length > 0)
    .join('\n');
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function probability(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return 0;
  }
  return Math.min(1, Math.max(0, value));
}

function strokes(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return null;
  }
  return value >= 1 && value <= MAX_STROKES ? value : null;
}

function writtenTotal(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    return null;
  }
  return value > 0 && value < 400 ? value : null;
}

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function parseRow(value: unknown, holes: number): ExtractedRow | null {
  if (!isRecord(value)) {
    return null;
  }
  const entries = Array.isArray(value.holes) ? value.holes.filter(isRecord) : [];
  const byHole = new Map<number, Record<string, unknown>>();
  entries.forEach((entry, index) => {
    const hole =
      typeof entry.hole === 'number' && Number.isInteger(entry.hole) ? entry.hole : index + 1;
    if (hole >= 1 && hole <= holes && !byHole.has(hole)) {
      byHole.set(hole, entry);
    }
  });
  const scores: (number | null)[] = [];
  const confidence: number[] = [];
  for (let hole = 1; hole <= holes; hole += 1) {
    const entry = byHole.get(hole);
    const score = strokes(entry?.strokes);
    scores.push(score);
    confidence.push(score === null ? 0 : probability(entry?.confidence));
  }
  if (scores.every((score) => score === null)) {
    return null;
  }
  return {
    name: text(value.name, 120),
    nameConfidence: probability(value.name_confidence),
    scores,
    confidence,
    out: holes === 18 ? writtenTotal(value.out_total) : null,
    in: holes === 18 ? writtenTotal(value.in_total) : null,
    total: writtenTotal(value.total),
  };
}

function isImplausible(score: number, holePar: number | undefined): boolean {
  if (holePar === undefined) {
    return false;
  }
  return score > holePar + MAX_OVER_PAR || (score === 1 && holePar >= 4);
}

function doubtImplausible(row: ExtractedRow, par: number[]): ExtractedRow {
  const confidence = row.confidence.map((value, index) => {
    const score = row.scores[index];
    return score !== null && score !== undefined && isImplausible(score, par[index])
      ? Math.min(value, DOUBTFUL)
      : value;
  });
  return { ...row, confidence };
}

function doubtWeakestHole(confidence: number[], start: number, end: number): number[] {
  let weakest = start;
  for (let index = start + 1; index < end; index += 1) {
    if ((confidence[index] ?? 0) < (confidence[weakest] ?? 0)) {
      weakest = index;
    }
  }
  return confidence.map((value, index) => (index === weakest ? Math.min(value, DOUBTFUL) : value));
}

function segmentDisagrees(
  scores: (number | null)[],
  start: number,
  end: number,
  written: number | null,
): boolean {
  if (written === null) {
    return false;
  }
  const segment = scores.slice(start, end);
  if (segment.some((score) => score === null)) {
    return false;
  }
  return segment.reduce<number>((sum, score) => sum + (score ?? 0), 0) !== written;
}

export function crossCheckTotals(row: ExtractedRow): ExtractedRow {
  const holes = row.scores.length;
  const half = holes === 18 ? 9 : holes;
  const segments: [number, number, number | null][] =
    holes === 18
      ? [
          [0, half, row.out],
          [half, holes, row.in],
        ]
      : [];
  let { confidence } = row;
  let segmentFlagged = false;
  for (const [start, end, written] of segments) {
    if (segmentDisagrees(row.scores, start, end, written)) {
      confidence = doubtWeakestHole(confidence, start, end);
      segmentFlagged = true;
    }
  }
  if (!segmentFlagged && segmentDisagrees(row.scores, 0, holes, row.total)) {
    confidence = doubtWeakestHole(confidence, 0, holes);
  }
  return { ...row, confidence };
}

export function parseExtraction(value: unknown, holes: number, par: number[] = []): Extraction {
  if (!isRecord(value)) {
    return { groupLabel: null, attested: null, rows: [] };
  }
  const players = Array.isArray(value.players) ? value.players : [];
  const rows = players
    .map((player: unknown) => parseRow(player, holes))
    .filter((row): row is ExtractedRow => row !== null)
    .slice(0, MAX_ROWS)
    .map((row) => crossCheckTotals(doubtImplausible(row, par)));
  const label = text(value.group_label, 40);
  return {
    groupLabel: label.length > 0 ? label : null,
    attested: typeof value.attested === 'boolean' ? value.attested : null,
    rows,
  };
}
