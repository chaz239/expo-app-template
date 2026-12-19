import type {
  CardRow,
  Course,
  GolfEvent,
  Organization,
  OrganizationKind,
  Player,
  Scorecard,
  ScoringSoftware,
} from '@/features/scoring/types';

export type NewOrganization = {
  name: string;
  kind: OrganizationKind;
  scoringSoftware: ScoringSoftware;
};

export type CourseInput = Omit<Course, 'id'> & { id?: string };

export type PlayerInput = Omit<Player, 'id'> & { id?: string };

export type EventInput = {
  name: string;
  date: string;
  courseId: string;
};

export type ReviewInput = {
  scorecardId: string;
  rows: CardRow[];
  correctedCells: number;
  confirm: boolean;
};

export type CardPhoto = {
  id: string;
  uri: string;
  sourceHash: string | null;
};

export type ClubRepository = {
  mode: 'remote' | 'demo';
  getOrganization: () => Promise<Organization | null>;
  createOrganization: (input: NewOrganization) => Promise<Organization>;
  joinOrganization: (code: string) => Promise<Organization>;
  setRetainCardPhotos: (organizationId: string, retain: boolean) => Promise<void>;
  listCourses: (organizationId: string) => Promise<Course[]>;
  saveCourse: (organizationId: string, input: CourseInput) => Promise<Course>;
  deleteCourse: (courseId: string) => Promise<void>;
  listPlayers: (organizationId: string) => Promise<Player[]>;
  savePlayer: (organizationId: string, input: PlayerInput) => Promise<Player>;
  deletePlayer: (playerId: string) => Promise<void>;
  listEvents: (organizationId: string) => Promise<GolfEvent[]>;
  createEvent: (organizationId: string, input: EventInput) => Promise<GolfEvent>;
  deleteEvent: (eventId: string) => Promise<void>;
  setEventStatus: (organization: Organization, eventId: string, finalize: boolean) => Promise<void>;
  listScorecards: (eventId: string) => Promise<Scorecard[]>;
  addScorecard: (organizationId: string, eventId: string, photo: CardPhoto) => Promise<Scorecard>;
  readScorecard: (scorecardId: string) => Promise<void>;
  saveReview: (input: ReviewInput) => Promise<void>;
  deleteScorecard: (scorecard: Scorecard) => Promise<void>;
  photoUrl: (scorecard: Scorecard) => Promise<string | null>;
};

export type ClubErrorCode =
  | 'not-signed-in'
  | 'invite-not-found'
  | 'course-in-use'
  | 'limit-reached'
  | 'reader-failed'
  | 'reader-unavailable'
  | 'duplicate-card'
  | 'event-finalized'
  | 'subscription-required'
  | 'not-found';

export class ClubError extends Error {
  readonly code: ClubErrorCode;

  constructor(code: ClubErrorCode, message: string) {
    super(message);
    this.name = 'ClubError';
    this.code = code;
  }
}
