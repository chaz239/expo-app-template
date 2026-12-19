import { createClient } from 'npm:@supabase/supabase-js@2';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { errorResponse, jsonResponse, preflightResponse } from '../_shared/cors.ts';
import { chunk, collectObjectPaths } from './storage-walk.ts';
import type { ListedEntry } from './storage-walk.ts';

const BUCKET = 'scorecards';
const REMOVE_BATCH = 100;

function lister(admin: SupabaseClient) {
  return async (prefix: string, offset: number, limit: number): Promise<ListedEntry[]> => {
    const { data, error } = await admin.storage
      .from(BUCKET)
      .list(prefix, { limit, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error) {
      throw error;
    }
    return (data ?? []).map((item) => ({ name: item.name, isFolder: item.id === null }));
  };
}

async function ownedClubIds(admin: SupabaseClient, userId: string): Promise<string[]> {
  const { data, error } = await admin.from('organizations').select('id').eq('created_by', userId);
  if (error) {
    throw error;
  }
  return (data ?? []).map((row: { id: string }) => row.id);
}

async function removeClubPhotos(admin: SupabaseClient, clubId: string): Promise<number> {
  const paths = await collectObjectPaths(lister(admin), clubId);
  for (const batch of chunk(paths, REMOVE_BATCH)) {
    const { error } = await admin.storage.from(BUCKET).remove(batch);
    if (error) {
      throw error;
    }
  }
  return paths.length;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return preflightResponse();
  }
  if (request.method !== 'POST') {
    return errorResponse('method not allowed', 405);
  }
  const authorization = request.headers.get('Authorization') ?? '';
  if (authorization.length === 0) {
    return errorResponse('unauthorized', 401);
  }
  const url = Deno.env.get('SUPABASE_URL') ?? '';
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (serviceKey.length === 0) {
    return errorResponse('service role key not available', 500);
  }
  const caller = createClient(url, anonKey, {
    global: { headers: { Authorization: authorization } },
  });
  const { data: userData } = await caller.auth.getUser();
  const user = userData.user;
  if (!user) {
    return errorResponse('unauthorized', 401);
  }
  const admin = createClient(url, serviceKey, { auth: { persistSession: false } });
  try {
    const clubs = await ownedClubIds(admin, user.id);
    let removed = 0;
    for (const clubId of clubs) {
      removed += await removeClubPhotos(admin, clubId);
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      throw error;
    }
    return jsonResponse({ ok: true, clubs: clubs.length, photosRemoved: removed });
  } catch (error) {
    console.error('delete-account failed', error);
    return errorResponse('account deletion failed', 500);
  }
});
