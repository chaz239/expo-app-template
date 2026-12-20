# RoundSnap project status

Recovery checkpoint. Read this first when resuming work. Updated 2026-12-20.

## Where the code is

- Branch: `claude/zen-noether-jxvc7o`, based on `main` at `2e06a01`.
- Pushed to GitHub: https://github.com/chaz239/expo-app-template/tree/claude/zen-noether-jxvc7o
  (not merged; no pull request yet).
- The app was renamed from ScoreDesk to RoundSnap. App id `app.roundsnap`, URL scheme
  `roundsnap://`, Expo slug `roundsnap`.
- A git bundle backup (`roundsnap.bundle`) is kept as well. To restore into any clone:

  ```bash
  git fetch /path/to/roundsnap.bundle claude/zen-noether-jxvc7o:claude/zen-noether-jxvc7o
  git checkout claude/zen-noether-jxvc7o
  ```

## Milestones

| Commit    | Milestone                                                                                    |
| --------- | -------------------------------------------------------------------------------------------- |
| `6756b88` | Phase 1: RoundSnap on the Expo template (capture, Gemini reading, review, results, exports)  |
| `5d55964` | Account deletion removes photos; club isolation, billing guards, database test suite in CI   |
| `c1af803` | Offline-safe card intake: persisted queue, idempotent uploads, retries, duplicate prevention |
| `36c76db` | Totals cross-check in the reader, 9-hole differentials, Golf League Tracker export           |
| `20930ba` | AI processing consent, integrations research, native testing and release docs                |
| `babdc2d` | Touch target fixes, storage isolation tests, this file                                       |
| `e63d7c7` | App id and draft legal, terms and account deletion pages in `site/`                          |
| latest    | Renamed to RoundSnap (`app.roundsnap`), legal pages filled with the owner's answers          |

## Phase 2 status

| Item                                     | Status     | Notes                                                                                          |
| ---------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| Account deletion removes photos          | Done       | `delete-account` edge function; old RPC revoked; owner deletion cascade bug fixed              |
| Upload retries                           | Done       | Capped exponential backoff, foreground retry, manual retry                                     |
| Offline capture recovery                 | Done       | Queue persisted, photos kept in `pending-cards/` until read, resumes at launch                 |
| Duplicate prevention                     | Done       | SHA-256 fingerprint on device plus unique index per event on the server                        |
| Extraction accuracy and confidence       | Done       | Written totals cross-checked per nine; implausible scores doubted; prompt handles column cards |
| Tests: illegible, missing, totals, multi | Done       | `supabase/functions/read-scorecard/extraction.test.ts`                                         |
| 9 and 18 hole WHS validation             | Done       | Course Handicap, net double bogey, 18-hole and official 9-hole differential, tested by hand    |
| Golf League Tracker CSV                  | Built      | Matches GLT's published import rules; one real import still needs a GLT account                |
| Golf Genius and GHIN                     | Researched | No documented score write API for either. See `docs/integrations.md`                           |
| Subscription enforcement                 | Done, off  | Webhook plus DB trigger; `enforce_event_limit` ships false until the webhook is live           |
| RLS, storage, cross-club audit           | Done       | 38 assertions in `supabase/tests/rls.test.sql`, run in CI against Postgres 16                  |
| Visual and accessibility review          | Done       | All controls named; touch targets raised to 44 pt; banners announce politely                   |
| Native testing and deployment docs       | Done       | `docs/native-testing-and-release.md`                                                           |
| App Store requirements                   | Listed     | `STORE-READINESS.md`, "RoundSnap status" section                                               |

## Checks last run (all passing)

- `bun run check`: typecheck, oxlint, oxfmt, knip, 40 scoring and intake tests
- `deno check`, `deno lint`, `deno test supabase/functions`: 24 tests
- `bash supabase/tests/run.sh`: all migrations plus 38 database assertions on Postgres 16
- `expo export -p ios -p android`: both bundles build
- Web demo walkthrough (Playwright): club, course, event, import, duplicate skipped, queue
  survives reload, review, results, accessibility scan of 11 screens

Not run here (needs owner hardware or accounts): iOS and Android device builds, camera, real
Gemini reads, RevenueCat sandbox purchases, a live Supabase project, a real Golf League Tracker
import.

## Blockers needing the owner

1. Register `roundsnap.app`, form RoundSnap LLC, set up `support@roundsnap.app`, and reserve
   RoundSnap and `app.roundsnap` in App Store Connect and Play Console.
2. Credentials for a staging Supabase project, a Gemini API key, RevenueCat keys, and an Expo
   account for device builds. No production deploys, purchases or merges without approval.
3. Store identity: legal pages in `site/` are filled except the mailing address, effective date,
   support reply time, Supabase and PostHog regions and the Gemini terms link; they need legal
   review and hosting at roundsnap.app. Icons and privacy labels remain (see
   `STORE-READINESS.md`).

## Next milestone

Device beta on a staging backend:

1. Open a pull request for review (not merged).
2. Staging Supabase: `db push`, deploy the three functions, set secrets, add the RevenueCat webhook.
3. `eas build --profile development-device` and run the test matrix in
   `docs/native-testing-and-release.md`, especially offline capture and real handwriting.
4. Tune the reader's confidence threshold on 50 or more real club cards and record accuracy.
5. Import a real export into Golf League Tracker and fix any column naming differences.
6. Then switch on `enforce_event_limit` and prepare the TestFlight build for approval.
