const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface EntitlementState {
  active: boolean;
  expiresAt: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringList(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value];
  }
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string');
  }
  return [];
}

export function supabaseUserIds(payload: unknown): string[] {
  if (!isRecord(payload) || !isRecord(payload.event)) {
    return [];
  }
  const { event } = payload;
  const candidates = [
    ...stringList(event.app_user_id),
    ...stringList(event.original_app_user_id),
    ...stringList(event.aliases),
    ...stringList(event.transferred_from),
    ...stringList(event.transferred_to),
  ];
  return [
    ...new Set(candidates.filter((id) => UUID_PATTERN.test(id)).map((id) => id.toLowerCase())),
  ];
}

function parseTime(value: unknown): number | null {
  if (typeof value !== 'string') {
    return null;
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

export function entitlementFromSubscriber(
  body: unknown,
  entitlementId: string,
  now: Date,
): EntitlementState {
  const inactive: EntitlementState = { active: false, expiresAt: null };
  if (!isRecord(body) || !isRecord(body.subscriber) || !isRecord(body.subscriber.entitlements)) {
    return inactive;
  }
  const entitlement = body.subscriber.entitlements[entitlementId];
  if (!isRecord(entitlement)) {
    return inactive;
  }
  if (entitlement.expires_date === null) {
    return { active: true, expiresAt: null };
  }
  const expires = parseTime(entitlement.expires_date);
  const grace = parseTime(entitlement.grace_period_expires_date);
  const effective = Math.max(expires ?? 0, grace ?? 0);
  if (effective === 0) {
    return inactive;
  }
  return { active: effective > now.getTime(), expiresAt: new Date(effective).toISOString() };
}

export function sameSecret(provided: string, expected: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(provided);
  const right = encoder.encode(expected);
  let difference = left.length ^ right.length;
  for (let index = 0; index < right.length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0 && expected.length > 0;
}
