import type {
  CardRow,
  Course,
  EventStatus,
  GolfEvent,
  HoleCount,
  Organization,
  OrganizationKind,
  Player,
  Scorecard,
  ScorecardStatus,
  ScoringSoftware,
} from '@/features/scoring/types';
import type { Tables } from '@/types/database';

const KINDS: readonly OrganizationKind[] = ['club', 'league', 'outing'];
const SOFTWARE: readonly ScoringSoftware[] = [
  'golf-genius',
  'bluegolf',
  'golf-league-tracker',
  'spreadsheet',
  'other',
];
const CARD_STATUSES: readonly ScorecardStatus[] = [
  'uploaded',
  'reading',
  'needs_review',
  'confirmed',
  'failed',
];

function oneOf<T extends string>(value: string, allowed: readonly T[], fallback: T): T {
  return allowed.find((candidate) => candidate === value) ?? fallback;
}

export function toOrganization(row: Tables<'organizations'>, role: string): Organization {
  return {
    id: row.id,
    name: row.name,
    kind: oneOf(row.kind, KINDS, 'club'),
    scoringSoftware: oneOf(row.scoring_software, SOFTWARE, 'other'),
    retainCardPhotos: row.retain_card_photos,
    inviteCode: row.invite_code,
    role: role === 'owner' ? 'owner' : 'staff',
  };
}

export function toCourse(row: Tables<'courses'>): Course {
  const holes: HoleCount = row.holes === 9 ? 9 : 18;
  return {
    id: row.id,
    name: row.name,
    teeName: row.tee_name,
    holes,
    par: row.par,
    strokeIndex: row.stroke_index,
    courseRating: row.course_rating,
    slope: row.slope,
  };
}

export function toPlayer(row: Tables<'players'>): Player {
  return {
    id: row.id,
    name: row.name,
    ghinNumber: row.ghin_number,
    handicapIndex: row.handicap_index,
  };
}

export function toEvent(row: Tables<'events'>): GolfEvent {
  const status: EventStatus = row.status === 'finalized' ? 'finalized' : 'open';
  return {
    id: row.id,
    name: row.name,
    date: row.event_date,
    courseId: row.course_id,
    status,
    createdAt: row.created_at,
  };
}

export function toCardRow(row: Tables<'card_rows'>): CardRow {
  return {
    id: row.id,
    position: row.position,
    nameAsRead: row.name_as_read,
    nameConfidence: row.name_confidence,
    playerId: row.player_id,
    scores: row.scores,
    confidence: row.confidence,
    cardOut: row.card_out,
    cardIn: row.card_in,
    cardTotal: row.card_total,
  };
}

export function toScorecard(row: Tables<'scorecards'>, rows: CardRow[]): Scorecard {
  return {
    id: row.id,
    eventId: row.event_id,
    imagePath: row.image_path,
    sourceHash: row.source_hash,
    status: oneOf(row.status, CARD_STATUSES, 'uploaded'),
    groupLabel: row.group_label,
    attested: row.attested,
    error: row.error,
    correctedCells: row.corrected_cells,
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at,
    rows: rows.toSorted((left, right) => left.position - right.position),
  };
}
