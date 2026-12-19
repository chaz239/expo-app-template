import { createClient } from 'npm:@supabase/supabase-js@2';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { errorResponse, jsonResponse, preflightResponse } from '../_shared/cors.ts';
import { buildPrompt, extractionSchema, parseExtraction } from './extraction.ts';
import type { Extraction } from './extraction.ts';

const MAX_BODY_BYTES = 2 * 1024;
const DEFAULT_MODEL = 'gemini-flash-latest';
const DEFAULT_DAILY_LIMIT = 400;
const GEMINI_TIMEOUT_MS = 45_000;
const MAX_ROSTER_HINTS = 200;

type CardContext = {
  id: string;
  organizationId: string;
  imagePath: string;
  holes: number;
  par: number[];
  courseName: string;
  roster: string[];
};

class ReadError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

async function parseBody(request: Request): Promise<string> {
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) {
    throw new ReadError('payload too large', 413);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ReadError('bad request', 400);
  }
  if (!isRecord(parsed) || typeof parsed.scorecardId !== 'string') {
    throw new ReadError('bad request', 400);
  }
  return parsed.scorecardId;
}

async function loadContext(supabase: SupabaseClient, scorecardId: string): Promise<CardContext> {
  const { data: card, error } = await supabase
    .from('scorecards')
    .select('id, organization_id, event_id, image_path, status')
    .eq('id', scorecardId)
    .maybeSingle();
  if (error || !card) {
    throw new ReadError('scorecard not found', 404);
  }
  if (card.status === 'confirmed') {
    throw new ReadError('scorecard already confirmed', 409);
  }
  if (typeof card.image_path !== 'string' || card.image_path.length === 0) {
    throw new ReadError('scorecard photo is gone', 410);
  }
  const { data: event } = await supabase
    .from('events')
    .select('course_id')
    .eq('id', card.event_id)
    .maybeSingle();
  const { data: course } = await supabase
    .from('courses')
    .select('name, holes, par')
    .eq('id', event?.course_id ?? '')
    .maybeSingle();
  if (!course) {
    throw new ReadError('course not found', 404);
  }
  const { data: players } = await supabase
    .from('players')
    .select('name')
    .eq('organization_id', card.organization_id)
    .order('name')
    .limit(MAX_ROSTER_HINTS);
  return {
    id: card.id,
    organizationId: card.organization_id,
    imagePath: card.image_path,
    holes: course.holes,
    par: course.par,
    courseName: course.name,
    roster: (players ?? []).map((player: { name: string }) => player.name),
  };
}

async function consumeQuota(supabase: SupabaseClient, organizationId: string): Promise<void> {
  const limit = Number(Deno.env.get('SCAN_DAILY_LIMIT') ?? DEFAULT_DAILY_LIMIT);
  const { data, error } = await supabase.rpc('consume_scan_quota', { org: organizationId });
  if (error) {
    throw new ReadError('quota check failed', 403);
  }
  if (typeof data === 'number' && Number.isFinite(limit) && data > limit) {
    throw new ReadError('daily scan limit reached', 429);
  }
}

async function downloadPhoto(supabase: SupabaseClient, path: string): Promise<string> {
  const { data, error } = await supabase.storage.from('scorecards').download(path);
  if (error || !data) {
    throw new ReadError('photo download failed', 502);
  }
  return encodeBase64(new Uint8Array(await data.arrayBuffer()));
}

async function callGemini(
  apiKey: string,
  model: string,
  photo: string,
  context: CardContext,
): Promise<unknown> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { inline_data: { mime_type: 'image/jpeg', data: photo } },
            { text: buildPrompt(context) },
          ],
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
        responseSchema: extractionSchema,
      },
    }),
  });
  if (!response.ok) {
    console.error('gemini responded', response.status, await response.text());
    throw new ReadError('reader unavailable', 502);
  }
  const payload: unknown = await response.json();
  const candidates =
    isRecord(payload) && Array.isArray(payload.candidates) ? payload.candidates : [];
  const first: unknown = candidates[0];
  const content = isRecord(first) && isRecord(first.content) ? first.content : null;
  const parts = content && Array.isArray(content.parts) ? content.parts : [];
  const textPart: unknown = parts.find(
    (part: unknown) => isRecord(part) && typeof part.text === 'string',
  );
  if (!isRecord(textPart) || typeof textPart.text !== 'string') {
    throw new ReadError('reader returned nothing', 502);
  }
  try {
    return JSON.parse(textPart.text);
  } catch {
    throw new ReadError('reader returned invalid data', 502);
  }
}

async function saveExtraction(
  supabase: SupabaseClient,
  context: CardContext,
  extraction: Extraction,
  raw: unknown,
  model: string,
  readMs: number,
): Promise<void> {
  const removed = await supabase.from('card_rows').delete().eq('scorecard_id', context.id);
  if (removed.error) {
    throw new ReadError('could not save rows', 500);
  }
  if (extraction.rows.length > 0) {
    const inserted = await supabase.from('card_rows').insert(
      extraction.rows.map((row, position) => ({
        organization_id: context.organizationId,
        scorecard_id: context.id,
        position,
        name_as_read: row.name,
        name_confidence: row.nameConfidence,
        scores: row.scores,
        confidence: row.confidence,
        card_out: row.out,
        card_in: row.in,
        card_total: row.total,
      })),
    );
    if (inserted.error) {
      console.error('card_rows insert failed', inserted.error);
      throw new ReadError('could not save rows', 500);
    }
  }
  const updated = await supabase
    .from('scorecards')
    .update({
      status: 'needs_review',
      group_label: extraction.groupLabel,
      attested: extraction.attested,
      model,
      error: null,
      raw_extraction: raw,
      read_ms: readMs,
    })
    .eq('id', context.id);
  if (updated.error) {
    throw new ReadError('could not save card', 500);
  }
}

async function markFailed(supabase: SupabaseClient, scorecardId: string, message: string) {
  await supabase
    .from('scorecards')
    .update({ status: 'failed', error: message })
    .eq('id', scorecardId)
    .neq('status', 'confirmed');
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
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authorization } } },
  );
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return errorResponse('unauthorized', 401);
  }
  const apiKey = Deno.env.get('GEMINI_API_KEY');
  if (!apiKey) {
    return errorResponse('GEMINI_API_KEY not set', 500);
  }
  const model = Deno.env.get('GEMINI_MODEL') ?? DEFAULT_MODEL;

  let scorecardId: string;
  try {
    scorecardId = await parseBody(request);
  } catch (error) {
    return error instanceof ReadError
      ? errorResponse(error.message, error.status)
      : errorResponse('bad request', 400);
  }

  try {
    const context = await loadContext(supabase, scorecardId);
    await consumeQuota(supabase, context.organizationId);
    await supabase
      .from('scorecards')
      .update({ status: 'reading', error: null })
      .eq('id', context.id);
    const startedAt = Date.now();
    const photo = await downloadPhoto(supabase, context.imagePath);
    const raw = await callGemini(apiKey, model, photo, context);
    const extraction = parseExtraction(raw, context.holes, context.par);
    if (extraction.rows.length === 0) {
      throw new ReadError('no players found on the card', 422);
    }
    await saveExtraction(supabase, context, extraction, raw, model, Date.now() - startedAt);
    return jsonResponse({ ok: true, scorecardId: context.id, rows: extraction.rows.length });
  } catch (error) {
    const known = error instanceof ReadError;
    if (!known) {
      console.error('read-scorecard failed', error);
    }
    const message = known ? error.message : 'reader failed';
    const status = known ? error.status : 500;
    if (status !== 404 && status !== 409) {
      await markFailed(supabase, scorecardId, message);
    }
    return errorResponse(message, status);
  }
});
