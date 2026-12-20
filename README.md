# ScoreDesk

**Signed cards in. Results out.**

ScoreDesk is an iOS app for golf club staff and league organizers. After a round, the organizer
photographs the signed paper scorecards. Gemini vision reads each player's name and hole-by-hole
strokes, the organizer checks what was read beside the photo of the card, and the confirmed results
export as CSV files for the club's tournament software and for handicap posting.

"ScoreDesk" is a placeholder name. It has not been checked for trademarks or App Store
availability; change it in `src/constants/brand.ts`, `app.json` and `supabase/config.toml`.

Built on Expo SDK 58 / React Native 0.88 / React 19 (React Compiler), TypeScript strict, Expo
Router typed routes, TanStack Query and Zustand, with Supabase, RevenueCat, PostHog and EAS. The
package manager is **bun**.

## How it works

1. **Set up the club.** The first person to sign in creates the club or league and becomes its
   owner. Staff join with the owner's 10 character invite code (Settings, Invite staff).
2. **Add the course.** Name, tee, 9 or 18 holes, par and stroke index per hole, course rating and
   slope. Rating and slope are optional, but net scores and score differentials need them.
3. **Add players** (optional). Name, GHIN number and handicap index. Players can also be added from
   a card while it is reviewed. A roster makes name matching and handicap exports work.
4. **Create an event** and photograph the cards, one per photo, or import photos from the library.
   Photos are shrunk to 2400 px JPEG on the phone and uploaded to private storage.
5. **Gemini reads each card** in the `read-scorecard` edge function: player names, strokes per
   hole, a confidence per box, the Out, In and Total the players wrote, and whether the card looks
   signed. The Gemini key never reaches the phone.
6. **Review.** Each card opens with the photo (pinch to zoom) above an editable grid. Unsure
   digits are amber, missing or impossible scores are red, and computed totals are checked against
   the totals written on the card. Names are matched to the roster automatically when the match is
   clear. A card cannot be confirmed while any hole or name is missing.
7. **Results and export.** A gross and net leaderboard (ties shown as T2), then three CSV exports
   shared through the iOS share sheet:
   - **Hole by hole**: one row per player with GHIN, date, course, tee, every hole, Out, In and
     Gross. Opens in Excel or Numbers and imports into league tools that accept a CSV.
   - **Enter Scores sheet**: card by card in the order the players were grouped, for keying into
     Golf Genius or BlueGolf by hand.
   - **Handicap posting sheet**: GHIN, course rating, slope, handicap index, course handicap,
     adjusted gross score (net double bogey, or par plus 5 without an index) and the score
     differential.
8. **Mark the event exported.** Card photos are deleted from storage at this point unless the
   owner turned on "Keep card photos after export". Scores stay.

### What is deliberately not built

- **No Golf Genius API push.** Golf Genius does not publish a public write API for scores. Until
  you hold an approved API key and documentation, the app exports a sheet in Enter Scores order
  instead of pretending to sync. Add the push behind a new edge function when you have access.
- **No direct GHIN posting.** Posting goes through the club's existing software or the GHIN app.
  The handicap sheet gives staff everything they need to post the same day.
- **Golf League Tracker's import format is unverified.** The hole by hole CSV is a plain, common
  layout. Check it against a real Golf League Tracker import and adjust
  `src/features/scoring/exports.ts` if its column names differ.
- **9 hole score differentials are left blank.** The WHS 9 hole calculation needs an expected
  score that is not computed here. Course handicaps and adjusted gross scores are still produced.
- **Sentry is not added.** PostHog's error autocapture (already in the template) reports crashes
  and the error boundary. Add Sentry if you want native crash symbolication.

## Runs with zero config (demo mode)

Every integration is guarded by a flag in `src/constants/config.ts`. With an empty `.env` the whole
app runs as a demo: clubs, courses, players and events are stored on the phone, photos are kept in
the app's documents folder, and each card is "read" with deterministic sample scores (including one
unsure box) so the review flow can be tried without Gemini. A banner on the Events screen says so,
and Settings has "Reset demo data".

| Capability                  | Keys                                                                                                         | Without them                                    |
| --------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------- |
| Supabase auth, data, photos | `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`                                                  | Demo mode, all data on the phone                |
| Card reading                | `GEMINI_API_KEY` as a Supabase **function secret** (never in `.env`)                                         | Cards fail to read with a clear error           |
| Subscriptions               | `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`, `EXPO_PUBLIC_REVENUECAT_ENTITLEMENT` | Unlimited events, paywall shows placeholder USD |
| Analytics                   | `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_POSTHOG_HOST`                                                        | No analytics                                    |

A build with `EXPO_PUBLIC_ENV=production` refuses to start without Supabase and RevenueCat keys
(`requiredProductionServices` in `src/constants/config.ts`), so a store build can never ship in
demo mode by accident.

## Pricing and the paywall

The free tier is one event. Creating a second event opens the RevenueCat paywall
(`src/features/events/hooks/use-new-event-gate.ts`). The subscription is "ScoreDesk Season"; the
placeholder prices in `src/constants/brand.ts` (249.99 USD a year, 39.99 USD a month, a 7 day
trial) are only shown when RevenueCat is not configured. Real prices come from your RevenueCat
offering. The entitlement id defaults to `pro`.

The app-side gate is a convenience. The real limit is enforced in the database: a trigger on
`events` refuses a club's event beyond `billing_settings.free_events` unless a member has an active
row in `subscriber_entitlements`, which only the `revenuecat-webhook` edge function writes, using
RevenueCat's REST API as the source of truth. Enforcement ships **off**
(`billing_settings.enforce_event_limit = false`); turn it on once the webhook is delivering.

## Setup

```bash
bun install
cp .env.example .env                       # optional, the app runs without any keys
bun run ios -- --device "iPhone 17 Pro"    # first native build (dev client)
bun run dev                                # everyday JS work over Metro
```

The camera, photo library, Liquid Glass and RevenueCat need a development build, not Expo Go. See
[`CLAUDE.md`](./CLAUDE.md) for when a native rebuild is needed.

### 1. Supabase

1. Create a project and put its URL and anon key in `.env`:

   ```
   EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```

2. Apply the migrations:

   ```bash
   bunx supabase link --project-ref YOUR-PROJECT-REF
   bunx supabase db push
   ```

   `20261219120000_scorecards.sql` creates `organizations`, `organization_members`, `courses`,
   `players`, `events`, `scorecards`, `card_rows` and `scan_usage`, each with row level security
   and per-command policies scoped to club membership; the private `scorecards` storage bucket
   (10 MB, JPEG only) with policies keyed on the club id in the object path; and the RPCs
   `create_organization`, `join_organization`, `consume_scan_quota` and `save_card_review` (saves
   a reviewed card atomically).
   `20261220090000_hardening.sql` limits which club columns members can update, adds
   `rotate_invite_code` (owners only), a per-event photo fingerprint that blocks duplicate cards,
   locks finalized events against new or changed cards, adds the server-side event limit and
   removes an owner's clubs when their account is deleted.

3. Turn on Apple and Google under Authentication, Providers, and add `scoredesk://` and
   `scoredesk://**` under Authentication, URL Configuration, Redirect URLs. The scheme must match
   `app.json` and `supabase/config.toml`.

4. Optionally regenerate types: `bunx supabase gen types typescript --linked > src/types/database.ts`.

### 2. Gemini card reading

Get a key from Google AI Studio, then:

```bash
bunx supabase secrets set GEMINI_API_KEY=your-key
bunx supabase secrets set GEMINI_MODEL=gemini-flash-latest   # optional, this is the default
bunx supabase secrets set SCAN_DAILY_LIMIT=400               # optional, cards per club per day
bunx supabase functions deploy read-scorecard
```

The function checks the caller's session, confirms the card belongs to one of their clubs,
consumes one unit of the club's daily quota, downloads the photo with the caller's own permissions,
asks Gemini for structured JSON (a response schema, not free text), clamps and validates every
value, and stores the rows for review. Details in
[`supabase/functions/README.md`](./supabase/functions/README.md).

Try the model on a few dozen of your own club's cards before launch. Handwriting, pencil and
card layouts vary, and the confidence threshold (`LOW_CONFIDENCE` in
`src/features/scoring/validation.ts`) may need tuning.

### 3. RevenueCat

Create an iOS app and an entitlement (default id `pro`) with a yearly and a monthly product in an
offering, then set `EXPO_PUBLIC_REVENUECAT_IOS_KEY`. Purchases only work on a real device with a
`development-device` build and a StoreKit configuration or sandbox tester.
`scripts/setup-revenuecat.sh` can create the project resources.

For server-side enforcement, deploy the webhook and point RevenueCat at it:

```bash
bunx supabase secrets set REVENUECAT_SECRET_KEY=sk_... REVENUECAT_WEBHOOK_AUTH="Bearer <random>"
bunx supabase functions deploy revenuecat-webhook --no-verify-jwt
bunx supabase functions deploy delete-account
```

In RevenueCat, Integrations, Webhooks: URL
`https://YOUR-PROJECT.supabase.co/functions/v1/revenuecat-webhook`, Authorization header equal to
`REVENUECAT_WEBHOOK_AUTH`.

### 4. PostHog

Set `EXPO_PUBLIC_POSTHOG_KEY` (and `EXPO_PUBLIC_POSTHOG_HOST` for the EU cloud). Product events are
typed in `src/lib/analytics-events.ts`: `organization_created`, `organization_joined`,
`course_saved`, `player_saved`, `event_created`, `event_gate_hit`, `card_captured`, `card_read`
(with read time), `card_read_failed`, `card_reviewed` (rows, corrected boxes, flagged boxes,
confirmed), `event_finalized` and `export_shared`, plus the template's onboarding, auth and paywall
events. `corrected_cells` divided by boxes read is the number to watch for reading accuracy.

### 5. EAS builds

```bash
eas init
eas build -p ios --profile development           # simulator dev client
eas build -p ios --profile development-device    # iPhone dev client
eas build -p ios --profile production
```

Set the `EXPO_PUBLIC_*` values as EAS environment variables (`scripts/setup-eas-env.sh` copies
them from `.env`). The app id is `com.scoredesk.app` on both platforms. Register it in App Store Connect and Play
Console before configuring Apple sign-in or in-app purchases; it cannot change after the first upload. Work through [`STORE-READINESS.md`](./STORE-READINESS.md) before submitting.

## Privacy

- Photos go to a private bucket readable only by members of the card's club, and are deleted when
  an event is marked exported unless the owner opts in to keeping them.
- Gemini receives the card photo plus the hole count, par and roster names as reading hints. Check
  Google's current data terms for the API tier you use before launch.
- Deleting an account goes through the `delete-account` edge function. It checks the caller's
  session, removes every card photo stored under the clubs that user created (Storage API, paged,
  so nothing is left behind), then deletes the auth user. The database removes those clubs with
  every course, player, event and score in them. Clubs the user only joined keep their cards, with
  the user's name taken off them.

## Project layout

```
src/app/                    routes only, each a one-line re-export of a feature screen
src/features/scoring/       pure, unit-tested golf logic: totals, WHS handicap maths, validation,
                            name matching, leaderboard, CSV exports, demo reading
src/features/club/          ClubRepository with a Supabase implementation and an on-device demo one
src/features/capture/       camera screen and the upload and read queue
src/features/review/        card review screen and its editable grid
src/features/events/        events list, new event, event detail
src/features/results/       leaderboard and exports
src/features/courses/       course list and editor
src/features/players/       roster list and editor
src/features/onboarding/    welcome, three questions, sign-in, club setup, paywall
supabase/migrations/        schema, RLS, storage, RPCs
supabase/functions/         read-scorecard (Gemini), delete-account, revenuecat-webhook,
                            secure-call (reference pattern)
supabase/tests/             database tests: RLS, storage, cross-club isolation, deletion, limits
docs/                       integrations research, native testing and release
```

## Checks

```bash
bun run check    # typecheck, lint, format check, knip and the scoring tests, as CI runs them
bun run test     # bun test src
```

CI also type-checks, lints and tests the edge functions with Deno, and runs every migration plus
`supabase/tests/rls.test.sql` against a Postgres 16 service. Locally, with any Postgres you can
throw away:

```bash
DENO_NO_PACKAGE_JSON=1 deno test supabase/functions
PGHOST=localhost PGUSER=postgres bash supabase/tests/run.sh
```

See [`docs/native-testing-and-release.md`](./docs/native-testing-and-release.md) for device testing
and builds, and [`docs/integrations.md`](./docs/integrations.md) for Golf League Tracker, Golf
Genius and GHIN.

## Credits

Built from an Expo app template (Supabase auth, RevenueCat paywall, PostHog, EAS). Licensed under
the [MIT License](./LICENSE). Golf Genius, BlueGolf, Golf League Tracker and GHIN are trademarks of
their owners; ScoreDesk is not affiliated with or endorsed by any of them.
