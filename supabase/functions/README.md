# Edge functions

## read-scorecard

Reads one photographed scorecard with Gemini and stores the rows for review. The app calls it right
after uploading a photo, and again from "Read again" on a card that failed.

Request: `POST { "scorecardId": "<uuid>" }` with the caller's `Authorization: Bearer <access
token>`.

1. The caller is verified with `supabase.auth.getUser()`, and every query runs with the caller's
   own token, so row level security decides what the function can see. A card outside the
   caller's clubs is a 404.
2. A card that is already confirmed is a 409.
3. `consume_scan_quota` counts the read against the club's daily limit (`SCAN_DAILY_LIMIT`,
   default 400). Over the limit is a 429 and the card is left as it was.
4. The photo is downloaded from the private `scorecards` bucket and sent to Gemini
   (`GEMINI_MODEL`, default `gemini-flash-latest`) with a JSON response schema, the hole count,
   par, and up to 200 roster names as spelling hints. The request times out after 45 seconds.
5. `extraction.ts` validates the answer: strokes are clamped to 1 to 20 or left empty, confidences
   to 0 to 1, rows are capped at 8, and anything malformed is dropped rather than guessed.
6. The rows replace any earlier reading and the card moves to `needs_review`. On any other failure
   the card is marked `failed` with a short reason the app shows.

```bash
bunx supabase secrets set GEMINI_API_KEY=your-key
bunx supabase functions deploy read-scorecard
```

Tests: `DENO_NO_PACKAGE_JSON=1 deno test supabase/functions`.

## delete-account

Called by Settings, Delete account. It verifies the caller's JWT, lists and removes every object in
the `scorecards` bucket under each club the caller created (walking nested folders a page of 100 at
a time), then deletes the auth user with the service role. A `before delete` trigger on
`auth.users` removes those clubs, and the database cascades take courses, players, events, cards
and scores with them. The old `delete_current_user` RPC is revoked so photos cannot be orphaned by
calling it directly.

```bash
bunx supabase functions deploy delete-account
```

The function uses the `SUPABASE_SERVICE_ROLE_KEY` that Supabase injects into every function; it
never reaches the app.

## revenuecat-webhook

Receives RevenueCat webhooks and records whether each Supabase user holds the entitlement. It never
trusts the webhook body for the entitlement itself: it checks the shared `Authorization` secret,
collects the Supabase user ids in the event (including transfers and aliases), then asks
RevenueCat's REST API (`GET /v1/subscribers/{id}`) for the current state and upserts
`subscriber_entitlements` with the service role. Billing grace periods count as active, lifetime
purchases have no expiry. A RevenueCat outage returns 502 so RevenueCat retries.

Secrets: `REVENUECAT_SECRET_KEY` (secret API key), `REVENUECAT_WEBHOOK_AUTH` (the exact
Authorization header value configured in RevenueCat), optional `REVENUECAT_ENTITLEMENT` (default
`pro`). Deploy with `--no-verify-jwt`; `supabase/config.toml` sets the same for local serving.

## secure-call

`secure-call` is the reference pattern for anything the app must not do from the client: hold a paid
API key, sign a request, or talk to a vendor that bills per call. The secret lives in Supabase, never
in the bundle, and the caller has to be a signed-in Supabase user.

Nothing in the app requires this function. With an empty `.env` the app never calls it.

### Flow

1. Preflight (`OPTIONS`) is answered from `_shared/cors.ts`.
2. The caller's `Authorization: Bearer <access token>` is verified with `supabase.auth.getUser()`.
   No session, no call.
3. The server secret is read from `Deno.env` and the request is rejected if it is missing.
4. The body is parsed and narrowed before use.
5. With no `UPSTREAM_URL` set the function echoes a typed result, so you can wire the client and see
   a real round trip before you have a vendor. Set `UPSTREAM_URL` (or replace `runAction`) and the
   same handler forwards the call with the secret attached.

### Before you ship this

The function verifies the caller and caps the request body at 32 KB, but it does **not** rate limit.
Any signed-in user can drive unlimited billed upstream calls. Add a per-user quota (a counter table
with an RLS-protected upsert is enough) before pointing `UPSTREAM_URL` at anything that costs money.

`Access-Control-Allow-Origin` is `*`. That is fine for a native client, which does not enforce CORS,
but tighten it to your own origin if you also call this function from the web build.

### Deploy

```bash
supabase functions deploy secure-call
supabase secrets set UPSTREAM_API_KEY=your-key
supabase secrets set UPSTREAM_URL=https://api.example.com/v1/do-something
```

### Call it from the app

```ts
const { data, error } = await supabase.functions.invoke('secure-call', {
  body: { action: 'ping', payload: { hello: 'world' } },
});
```
