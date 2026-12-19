import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import { demoReading } from '@/features/scoring/demo-reading';
import type { Course, GolfEvent, Organization, Player, Scorecard } from '@/features/scoring/types';
import { isRecord } from '@/lib/guards';

import { ClubError } from './repository';
import type { ClubRepository } from './repository';

const STORAGE_KEY = 'club.demo.v1';
const PHOTO_FOLDER = 'scorecards';

type DemoState = {
  organization: Organization | null;
  courses: Course[];
  players: Player[];
  events: GolfEvent[];
  scorecards: Scorecard[];
};

const emptyState: DemoState = {
  organization: null,
  courses: [],
  players: [],
  events: [],
  scorecards: [],
};

let cache: DemoState | null = null;

function isDemoState(value: unknown): value is DemoState {
  return (
    isRecord(value) &&
    Array.isArray(value.courses) &&
    Array.isArray(value.players) &&
    Array.isArray(value.events) &&
    Array.isArray(value.scorecards)
  );
}

async function load(): Promise<DemoState> {
  if (cache) {
    return cache;
  }
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  let parsed: unknown = null;
  try {
    parsed = stored ? JSON.parse(stored) : null;
  } catch {
    parsed = null;
  }
  cache = isDemoState(parsed) ? parsed : { ...emptyState };
  return cache;
}

async function update(mutate: (state: DemoState) => DemoState): Promise<DemoState> {
  const next = mutate(await load());
  cache = next;
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

function requireOrganization(state: DemoState): Organization {
  if (!state.organization) {
    throw new ClubError('not-found', 'No club or league set up yet.');
  }
  return state.organization;
}

function seedFrom(id: string): number {
  let hash = 0;
  for (const char of id) {
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 2_147_483_647;
  }
  return hash;
}

function persistPhoto(uri: string, id: string): string {
  try {
    const folder = new Directory(Paths.document, PHOTO_FOLDER);
    folder.create({ idempotent: true, intermediates: true });
    const target = new File(folder, `${id}.jpg`);
    new File(uri).copySync(target, { overwrite: true });
    return target.uri;
  } catch {
    return uri;
  }
}

function deletePhoto(uri: string | null): void {
  if (!uri) {
    return;
  }
  const file = new File(uri);
  if (file.exists) {
    file.delete();
  }
}

function replaceCard(
  state: DemoState,
  id: string,
  change: (card: Scorecard) => Scorecard,
): DemoState {
  return {
    ...state,
    scorecards: state.scorecards.map((card) => (card.id === id ? change(card) : card)),
  };
}

export const localRepository: ClubRepository = {
  mode: 'demo',

  async getOrganization() {
    const state = await load();
    return state.organization;
  },

  async createOrganization(input) {
    const organization: Organization = {
      id: Crypto.randomUUID(),
      name: input.name.trim(),
      kind: input.kind,
      scoringSoftware: input.scoringSoftware,
      retainCardPhotos: false,
      inviteCode: null,
      role: 'owner',
    };
    await update((state) => ({ ...state, organization }));
    return organization;
  },

  joinOrganization() {
    return Promise.reject(
      new ClubError('invite-not-found', 'Invite codes need a connected backend.'),
    );
  },

  async setRetainCardPhotos(_organizationId, retain) {
    await update((state) => ({
      ...state,
      organization: state.organization ? { ...state.organization, retainCardPhotos: retain } : null,
    }));
  },

  async listCourses() {
    const state = await load();
    return state.courses.toSorted((left, right) => left.name.localeCompare(right.name));
  },

  async saveCourse(_organizationId, input) {
    const course: Course = { ...input, id: input.id ?? Crypto.randomUUID() };
    await update((state) => ({
      ...state,
      courses: [...state.courses.filter((existing) => existing.id !== course.id), course],
    }));
    return course;
  },

  async deleteCourse(courseId) {
    const state = await load();
    if (state.events.some((event) => event.courseId === courseId)) {
      throw new ClubError('course-in-use', 'An event uses this course.');
    }
    await update((current) => ({
      ...current,
      courses: current.courses.filter((course) => course.id !== courseId),
    }));
  },

  async listPlayers() {
    const state = await load();
    return state.players.toSorted((left, right) => left.name.localeCompare(right.name));
  },

  async savePlayer(_organizationId, input) {
    const ghin = input.ghinNumber?.trim() ?? '';
    const player: Player = {
      ...input,
      name: input.name.trim(),
      ghinNumber: ghin.length > 0 ? ghin : null,
      id: input.id ?? Crypto.randomUUID(),
    };
    await update((state) => ({
      ...state,
      players: [...state.players.filter((existing) => existing.id !== player.id), player],
    }));
    return player;
  },

  async deletePlayer(playerId) {
    await update((state) => ({
      ...state,
      players: state.players.filter((player) => player.id !== playerId),
      scorecards: state.scorecards.map((card) => ({
        ...card,
        rows: card.rows.map((row) =>
          row.playerId === playerId ? { ...row, playerId: null } : row,
        ),
      })),
    }));
  },

  async listEvents() {
    const state = await load();
    return state.events.toSorted(
      (left, right) =>
        right.date.localeCompare(left.date) || right.createdAt.localeCompare(left.createdAt),
    );
  },

  async createEvent(_organizationId, input) {
    const event: GolfEvent = {
      id: Crypto.randomUUID(),
      name: input.name.trim(),
      date: input.date,
      courseId: input.courseId,
      status: 'open',
      createdAt: new Date().toISOString(),
    };
    await update((state) => ({ ...state, events: [...state.events, event] }));
    return event;
  },

  async deleteEvent(eventId) {
    const state = await load();
    for (const card of state.scorecards.filter((item) => item.eventId === eventId)) {
      deletePhoto(card.imagePath);
    }
    await update((current) => ({
      ...current,
      events: current.events.filter((event) => event.id !== eventId),
      scorecards: current.scorecards.filter((card) => card.eventId !== eventId),
    }));
  },

  async setEventStatus(organization, eventId, finalize) {
    const state = await load();
    const dropPhotos = finalize && !organization.retainCardPhotos;
    if (dropPhotos) {
      for (const card of state.scorecards.filter((item) => item.eventId === eventId)) {
        deletePhoto(card.imagePath);
      }
    }
    await update((current) => ({
      ...current,
      events: current.events.map((event) =>
        event.id === eventId ? { ...event, status: finalize ? 'finalized' : 'open' } : event,
      ),
      scorecards: current.scorecards.map((card) =>
        dropPhotos && card.eventId === eventId ? { ...card, imagePath: null } : card,
      ),
    }));
  },

  async listScorecards(eventId) {
    const state = await load();
    return state.scorecards
      .filter((card) => card.eventId === eventId)
      .toSorted((left, right) => left.createdAt.localeCompare(right.createdAt));
  },

  async addScorecard(_organizationId, eventId, photo) {
    const current = await load();
    const existing = current.scorecards.find((item) => item.id === photo.id);
    if (existing) {
      return existing;
    }
    const event = current.events.find((item) => item.id === eventId);
    if (event?.status === 'finalized') {
      throw new ClubError('event-finalized', 'This event is finalized.');
    }
    const duplicate =
      photo.sourceHash !== null &&
      current.scorecards.some(
        (item) => item.eventId === eventId && item.sourceHash === photo.sourceHash,
      );
    if (duplicate) {
      throw new ClubError('duplicate-card', 'This photo is already in the event.');
    }
    const { id } = photo;
    const card: Scorecard = {
      id,
      eventId,
      sourceHash: photo.sourceHash,
      imagePath: persistPhoto(photo.uri, id),
      status: 'uploaded',
      groupLabel: null,
      attested: null,
      error: null,
      correctedCells: 0,
      createdAt: new Date().toISOString(),
      confirmedAt: null,
      rows: [],
    };
    await update((state) => ({ ...state, scorecards: [...state.scorecards, card] }));
    return card;
  },

  async readScorecard(scorecardId) {
    await update((state) =>
      replaceCard(state, scorecardId, (card) => ({ ...card, status: 'reading' })),
    );
    const state = await load();
    requireOrganization(state);
    const card = state.scorecards.find((item) => item.id === scorecardId);
    const event = state.events.find((item) => item.id === card?.eventId);
    const course = state.courses.find((item) => item.id === event?.courseId);
    if (!card || !course) {
      throw new ClubError('not-found', 'Card or course not found.');
    }
    const rows = demoReading(course, state.players, seedFrom(card.id), () => Crypto.randomUUID());
    await update((current) =>
      replaceCard(current, scorecardId, (existing) => ({
        ...existing,
        status: 'needs_review',
        groupLabel: `Group ${current.scorecards.filter((item) => item.eventId === existing.eventId).indexOf(existing) + 1}`,
        attested: true,
        error: null,
        rows,
      })),
    );
  },

  async saveReview(input) {
    const current = await load();
    const reviewed = current.scorecards.find((item) => item.id === input.scorecardId);
    const event = current.events.find((item) => item.id === reviewed?.eventId);
    if (event?.status === 'finalized') {
      throw new ClubError('event-finalized', 'This event is finalized.');
    }
    await update((state) =>
      replaceCard(state, input.scorecardId, (card) => ({
        ...card,
        rows: input.rows,
        correctedCells: input.correctedCells,
        status: input.confirm ? 'confirmed' : 'needs_review',
        confirmedAt: input.confirm ? new Date().toISOString() : null,
      })),
    );
  },

  async deleteScorecard(scorecard) {
    deletePhoto(scorecard.imagePath);
    await update((state) => ({
      ...state,
      scorecards: state.scorecards.filter((card) => card.id !== scorecard.id),
    }));
  },

  photoUrl(scorecard) {
    return Promise.resolve(scorecard.imagePath);
  },
};

export async function clearDemoData(): Promise<void> {
  const state = await load();
  for (const card of state.scorecards) {
    deletePhoto(card.imagePath);
  }
  cache = { ...emptyState };
  await AsyncStorage.removeItem(STORAGE_KEY);
}
