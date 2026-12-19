import { assertEquals } from 'jsr:@std/assert@1';

import { entitlementFromSubscriber, sameSecret, supabaseUserIds } from './entitlement.ts';

const NOW = new Date('2027-03-01T12:00:00Z');
const USER = '0b6f3c1e-2a4d-4f7e-9c1a-3d5e7f9a1b2c';
const OTHER = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';

function subscriber(entitlements: Record<string, unknown>) {
  return { subscriber: { entitlements } };
}

Deno.test('an unexpired entitlement is active', () => {
  const state = entitlementFromSubscriber(
    subscriber({ pro: { expires_date: '2027-04-01T00:00:00Z' } }),
    'pro',
    NOW,
  );
  assertEquals(state, { active: true, expiresAt: '2027-04-01T00:00:00.000Z' });
});

Deno.test('an expired entitlement is inactive but keeps its expiry', () => {
  const state = entitlementFromSubscriber(
    subscriber({ pro: { expires_date: '2027-02-01T00:00:00Z' } }),
    'pro',
    NOW,
  );
  assertEquals(state, { active: false, expiresAt: '2027-02-01T00:00:00.000Z' });
});

Deno.test('a billing grace period keeps the entitlement active', () => {
  const state = entitlementFromSubscriber(
    subscriber({
      pro: {
        expires_date: '2027-02-28T00:00:00Z',
        grace_period_expires_date: '2027-03-10T00:00:00Z',
      },
    }),
    'pro',
    NOW,
  );
  assertEquals(state.active, true);
});

Deno.test('a lifetime entitlement has no expiry', () => {
  const state = entitlementFromSubscriber(subscriber({ pro: { expires_date: null } }), 'pro', NOW);
  assertEquals(state, { active: true, expiresAt: null });
});

Deno.test('a different entitlement or a malformed body is inactive', () => {
  assertEquals(
    entitlementFromSubscriber(subscriber({ basic: { expires_date: null } }), 'pro', NOW).active,
    false,
  );
  assertEquals(entitlementFromSubscriber({ error: 'nope' }, 'pro', NOW).active, false);
  assertEquals(entitlementFromSubscriber(null, 'pro', NOW).active, false);
});

Deno.test('only Supabase user ids are refreshed, including transfers', () => {
  const ids = supabaseUserIds({
    event: {
      type: 'TRANSFER',
      app_user_id: '$RCAnonymousID:abc',
      transferred_from: [USER.toUpperCase()],
      transferred_to: [OTHER],
      aliases: ['$RCAnonymousID:abc', USER],
    },
  });
  assertEquals(ids, [USER, OTHER]);
  assertEquals(supabaseUserIds({}), []);
});

Deno.test('the webhook secret must match exactly', () => {
  assertEquals(sameSecret('Bearer abc', 'Bearer abc'), true);
  assertEquals(sameSecret('Bearer abd', 'Bearer abc'), false);
  assertEquals(sameSecret('Bearer ab', 'Bearer abc'), false);
  assertEquals(sameSecret('', ''), false);
});
