import { FunctionsHttpError } from '@supabase/supabase-js';
import { File } from 'expo-file-system';

import type { Organization, Scorecard } from '@/features/scoring/types';
import { isRecord } from '@/lib/guards';
import { toJson } from '@/lib/json';
import { supabase } from '@/lib/supabase';

import { toCardRow, toCourse, toEvent, toOrganization, toPlayer, toScorecard } from './mappers';
import { ClubError } from './repository';
import type { ClubRepository, CourseInput, PlayerInput } from './repository';

const BUCKET = 'scorecards';
const SIGNED_URL_SECONDS = 60 * 60;
const FOREIGN_KEY_VIOLATION = '23503';
const UNIQUE_VIOLATION = '23505';
const DUPLICATE_PHOTO_INDEX = 'scorecards_event_source_hash_idx';

type PostgrestFailure = { code?: string; message: string; hint?: string } | null;

function ruleError(error: PostgrestFailure): ClubError | null {
  if (error?.hint === 'event-finalized') {
    return new ClubError('event-finalized', error.message);
  }
  if (error?.hint === 'subscription-required') {
    return new ClubError('subscription-required', error.message);
  }
  if (error?.code === UNIQUE_VIOLATION && error.message.includes(DUPLICATE_PHOTO_INDEX)) {
    return new ClubError('duplicate-card', error.message);
  }
  return null;
}

function checkRules(error: PostgrestFailure): void {
  const refusal = ruleError(error);
  if (refusal) {
    throw refusal;
  }
  check(error);
}

function isAlreadyStored(error: unknown): boolean {
  if (!isRecord(error)) {
    return false;
  }
  const message = typeof error.message === 'string' ? error.message : '';
  return error.statusCode === '409' || error.status === 409 || /already exists/iu.test(message);
}

async function findScorecard(id: string): Promise<Scorecard | null> {
  const { data, error } = await supabase.from('scorecards').select('*').eq('id', id).maybeSingle();
  check(error);
  return data ? toScorecard(data, []) : null;
}

function check(error: PostgrestFailure): void {
  if (error) {
    throw new Error(error.message);
  }
}

function required<T>(data: T | null, error: PostgrestFailure): T {
  check(error);
  if (data === null) {
    throw new ClubError('not-found', 'Nothing came back from the server.');
  }
  return data;
}

async function currentUserId(): Promise<string> {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) {
    throw new ClubError('not-signed-in', 'Sign in to continue.');
  }
  return id;
}

async function loadOrganization(organizationId: string, role: string): Promise<Organization> {
  const { data, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', organizationId)
    .single();
  return toOrganization(required(data, error), role);
}

async function getOrganization(): Promise<Organization | null> {
  const userId = await currentUserId();
  const { data, error } = await supabase
    .from('organization_members')
    .select('organization_id, role')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  check(error);
  if (!data) {
    return null;
  }
  return await loadOrganization(data.organization_id, data.role);
}

function courseColumns(organizationId: string, input: CourseInput) {
  return {
    organization_id: organizationId,
    name: input.name.trim(),
    tee_name: input.teeName.trim(),
    holes: input.holes,
    par: input.par,
    stroke_index: input.strokeIndex,
    course_rating: input.courseRating,
    slope: input.slope,
  };
}

function playerColumns(organizationId: string, input: PlayerInput) {
  const ghin = input.ghinNumber?.trim() ?? '';
  return {
    organization_id: organizationId,
    name: input.name.trim(),
    ghin_number: ghin.length > 0 ? ghin : null,
    handicap_index: input.handicapIndex,
  };
}

async function responseError(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    return isRecord(body) && typeof body.error === 'string' ? body.error : 'failed';
  } catch {
    return 'failed';
  }
}

async function functionErrorMessage(error: unknown): Promise<{ status: number; message: string }> {
  if (error instanceof FunctionsHttpError) {
    const response: unknown = error.context;
    if (response instanceof Response) {
      return { status: response.status, message: await responseError(response) };
    }
  }
  return { status: 0, message: error instanceof Error ? error.message : 'failed' };
}

async function removePhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) {
    return;
  }
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  check(error);
}

export const remoteRepository: ClubRepository = {
  mode: 'remote',

  getOrganization,

  async createOrganization(input) {
    await currentUserId();
    const { data, error } = await supabase.rpc('create_organization', {
      org_name: input.name,
      org_kind: input.kind,
      software: input.scoringSoftware,
    });
    return await loadOrganization(required(data, error), 'owner');
  },

  async joinOrganization(code) {
    await currentUserId();
    const { data, error } = await supabase.rpc('join_organization', { code });
    if (error?.code === 'P0002') {
      throw new ClubError('invite-not-found', error.message);
    }
    const organizationId = required(data, error);
    const organization = await getOrganization();
    return organization ?? (await loadOrganization(organizationId, 'staff'));
  },

  async setRetainCardPhotos(organizationId, retain) {
    const { error } = await supabase
      .from('organizations')
      .update({ retain_card_photos: retain })
      .eq('id', organizationId);
    check(error);
  },

  async listCourses(organizationId) {
    const { data, error } = await supabase
      .from('courses')
      .select('*')
      .eq('organization_id', organizationId)
      .order('name');
    check(error);
    return (data ?? []).map(toCourse);
  },

  async saveCourse(organizationId, input) {
    const columns = courseColumns(organizationId, input);
    const query = input.id
      ? supabase.from('courses').update(columns).eq('id', input.id).select('*').single()
      : supabase.from('courses').insert(columns).select('*').single();
    const { data, error } = await query;
    return toCourse(required(data, error));
  },

  async deleteCourse(courseId) {
    const { error } = await supabase.from('courses').delete().eq('id', courseId);
    if (error?.code === FOREIGN_KEY_VIOLATION) {
      throw new ClubError('course-in-use', error.message);
    }
    check(error);
  },

  async listPlayers(organizationId) {
    const { data, error } = await supabase
      .from('players')
      .select('*')
      .eq('organization_id', organizationId)
      .order('name');
    check(error);
    return (data ?? []).map(toPlayer);
  },

  async savePlayer(organizationId, input) {
    const columns = playerColumns(organizationId, input);
    const query = input.id
      ? supabase.from('players').update(columns).eq('id', input.id).select('*').single()
      : supabase.from('players').insert(columns).select('*').single();
    const { data, error } = await query;
    return toPlayer(required(data, error));
  },

  async deletePlayer(playerId) {
    const { error } = await supabase.from('players').delete().eq('id', playerId);
    check(error);
  },

  async listEvents(organizationId) {
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('organization_id', organizationId)
      .order('event_date', { ascending: false })
      .order('created_at', { ascending: false });
    check(error);
    return (data ?? []).map(toEvent);
  },

  async createEvent(organizationId, input) {
    const { data, error } = await supabase
      .from('events')
      .insert({
        organization_id: organizationId,
        course_id: input.courseId,
        name: input.name.trim(),
        event_date: input.date,
      })
      .select('*')
      .single();
    checkRules(error);
    return toEvent(required(data, error));
  },

  async deleteEvent(eventId) {
    const { data } = await supabase.from('scorecards').select('image_path').eq('event_id', eventId);
    await removePhotos((data ?? []).flatMap((row) => (row.image_path ? [row.image_path] : [])));
    const { error } = await supabase.from('events').delete().eq('id', eventId);
    check(error);
  },

  async setEventStatus(organization, eventId, finalize) {
    if (finalize && !organization.retainCardPhotos) {
      const { data } = await supabase
        .from('scorecards')
        .select('id, image_path')
        .eq('event_id', eventId)
        .not('image_path', 'is', null);
      const paths = (data ?? []).flatMap((row) => (row.image_path ? [row.image_path] : []));
      await removePhotos(paths);
      if (paths.length > 0) {
        const cleared = await supabase
          .from('scorecards')
          .update({ image_path: null })
          .eq('event_id', eventId);
        check(cleared.error);
      }
    }
    const { error } = await supabase
      .from('events')
      .update({ status: finalize ? 'finalized' : 'open' })
      .eq('id', eventId);
    check(error);
  },

  async listScorecards(eventId) {
    const { data: cards, error } = await supabase
      .from('scorecards')
      .select('*')
      .eq('event_id', eventId)
      .order('created_at', { ascending: true });
    check(error);
    const ids = (cards ?? []).map((card) => card.id);
    if (ids.length === 0) {
      return [];
    }
    const { data: rows, error: rowsError } = await supabase
      .from('card_rows')
      .select('*')
      .in('scorecard_id', ids);
    check(rowsError);
    const grouped = new Map<string, ReturnType<typeof toCardRow>[]>();
    for (const row of rows ?? []) {
      const list = grouped.get(row.scorecard_id) ?? [];
      list.push(toCardRow(row));
      grouped.set(row.scorecard_id, list);
    }
    return (cards ?? []).map((card) => toScorecard(card, grouped.get(card.id) ?? []));
  },

  async addScorecard(organizationId, eventId, photo) {
    const existing = await findScorecard(photo.id);
    if (existing) {
      return existing;
    }
    const path = `${organizationId}/${eventId}/${photo.id}.jpg`;
    const bytes = await new File(photo.uri).bytes();
    const upload = await supabase.storage
      .from(BUCKET)
      .upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
    if (upload.error && !isAlreadyStored(upload.error)) {
      check(upload.error);
    }
    const { data, error } = await supabase
      .from('scorecards')
      .insert({
        id: photo.id,
        organization_id: organizationId,
        event_id: eventId,
        image_path: path,
        source_hash: photo.sourceHash,
      })
      .select('*')
      .single();
    if (error?.code === UNIQUE_VIOLATION && !error.message.includes(DUPLICATE_PHOTO_INDEX)) {
      const saved = await findScorecard(photo.id);
      if (saved) {
        return saved;
      }
    }
    if (error) {
      await removePhotos([path]);
    }
    checkRules(error);
    return toScorecard(required(data, error), []);
  },

  async readScorecard(scorecardId) {
    const result = await supabase.functions.invoke<unknown>('read-scorecard', {
      body: { scorecardId },
    });
    const cause: unknown = result.error;
    if (!cause) {
      return;
    }
    const failure = await functionErrorMessage(cause);
    if (failure.status === 409) {
      return;
    }
    if (failure.status === 429) {
      throw new ClubError('limit-reached', failure.message);
    }
    if (failure.status === 0 || failure.status >= 500) {
      throw new ClubError('reader-unavailable', failure.message);
    }
    throw new ClubError('reader-failed', failure.message);
  },

  async saveReview(input) {
    const { error } = await supabase.rpc('save_card_review', {
      card: input.scorecardId,
      card_rows_json: toJson(
        input.rows.map((row) => ({
          id: row.id,
          position: row.position,
          name_as_read: row.nameAsRead,
          name_confidence: row.nameConfidence,
          player_id: row.playerId,
          scores: row.scores,
          confidence: row.confidence,
          card_out: row.cardOut,
          card_in: row.cardIn,
          card_total: row.cardTotal,
        })),
      ),
      corrected: input.correctedCells,
      confirm: input.confirm,
    });
    checkRules(error);
  },

  async deleteScorecard(scorecard: Scorecard) {
    if (scorecard.imagePath) {
      await removePhotos([scorecard.imagePath]);
    }
    const { error } = await supabase.from('scorecards').delete().eq('id', scorecard.id);
    check(error);
  },

  async photoUrl(scorecard) {
    if (!scorecard.imagePath) {
      return null;
    }
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(scorecard.imagePath, SIGNED_URL_SECONDS);
    return required(data, error).signedUrl;
  },
};
