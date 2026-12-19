import { createClient } from 'npm:@supabase/supabase-js@2';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { errorResponse, jsonResponse } from '../_shared/cors.ts';
import { entitlementFromSubscriber, sameSecret, supabaseUserIds } from './entitlement.ts';

const REVENUECAT_API = 'https://api.revenuecat.com/v1/subscribers/';

async function refreshUser(
  admin: SupabaseClient,
  userId: string,
  secretKey: string,
  entitlementId: string,
): Promise<boolean> {
  const response = await fetch(`${REVENUECAT_API}${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${secretKey}`, Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`revenuecat ${response.status}`);
  }
  const state = entitlementFromSubscriber(await response.json(), entitlementId, new Date());
  const { error } = await admin.from('subscriber_entitlements').upsert({
    user_id: userId,
    entitlement: entitlementId,
    active: state.active,
    expires_at: state.expiresAt,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    if (error.code === '23503') {
      return false;
    }
    throw error;
  }
  return state.active;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') {
    return errorResponse('method not allowed', 405);
  }
  const expected = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';
  if (!sameSecret(request.headers.get('Authorization') ?? '', expected)) {
    return errorResponse('unauthorized', 401);
  }
  const secretKey = Deno.env.get('REVENUECAT_SECRET_KEY');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secretKey || !supabaseUrl || !serviceKey) {
    return errorResponse('not configured', 500);
  }
  const entitlementId = Deno.env.get('REVENUECAT_ENTITLEMENT') ?? 'pro';
  let payload: unknown = null;
  try {
    payload = await request.json();
  } catch {
    return errorResponse('invalid body', 400);
  }
  const userIds = supabaseUserIds(payload);
  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  try {
    const results = await Promise.all(
      userIds.map((id) => refreshUser(admin, id, secretKey, entitlementId)),
    );
    return jsonResponse({
      ok: true,
      refreshed: userIds.length,
      active: results.filter(Boolean).length,
    });
  } catch (error_) {
    console.error('entitlement refresh failed', error_);
    return errorResponse('refresh failed', 502);
  }
});
