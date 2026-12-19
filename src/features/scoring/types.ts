export type HoleCount = 9 | 18;

export type OrganizationKind = 'club' | 'league' | 'outing';

export type ScoringSoftware =
  | 'golf-genius'
  | 'bluegolf'
  | 'golf-league-tracker'
  | 'spreadsheet'
  | 'other';

export type Organization = {
  id: string;
  name: string;
  kind: OrganizationKind;
  scoringSoftware: ScoringSoftware;
  retainCardPhotos: boolean;
  inviteCode: string | null;
  role: 'owner' | 'staff';
};

export type Course = {
  id: string;
  name: string;
  teeName: string;
  holes: HoleCount;
  par: number[];
  strokeIndex: number[];
  courseRating: number | null;
  slope: number | null;
};

export type Player = {
  id: string;
  name: string;
  ghinNumber: string | null;
  handicapIndex: number | null;
};

export type EventStatus = 'open' | 'finalized';

export type GolfEvent = {
  id: string;
  name: string;
  date: string;
  courseId: string;
  status: EventStatus;
  createdAt: string;
};

export type ScorecardStatus = 'uploaded' | 'reading' | 'needs_review' | 'confirmed' | 'failed';

export type HoleScore = number | null;

export type CardRow = {
  id: string;
  position: number;
  nameAsRead: string;
  nameConfidence: number;
  playerId: string | null;
  scores: HoleScore[];
  confidence: number[];
  cardOut: number | null;
  cardIn: number | null;
  cardTotal: number | null;
};

export type Scorecard = {
  id: string;
  eventId: string;
  imagePath: string | null;
  sourceHash?: string | null;
  status: ScorecardStatus;
  groupLabel: string | null;
  attested: boolean | null;
  error: string | null;
  correctedCells: number;
  createdAt: string;
  confirmedAt: string | null;
  rows: CardRow[];
};
