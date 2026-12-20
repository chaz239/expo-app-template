# Native testing and release

How to take ScoreDesk from this repository to TestFlight and Google Play internal testing, and what
to test on real hardware. None of these steps were run from the cloud workspace this was written in:
they need a Mac with Xcode, an Expo account, an Apple Developer account and a Google Play Console
account. Each step says which.

Nothing in this guide deploys to production. Production builds and store submissions are the last
step and need the owner's approval.

## 0. One-time setup (owner)

| What                                  | Where                                                             | Needed for                                              |
| ------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------- |
| Register `com.scoredesk.app`          | Apple Developer (Identifiers) and Play Console; set in `app.json` | Every store build. Cannot change after the first upload |
| Expo account and `eas init`           | `eas.json`, `app.json` `extra.eas.projectId`                      | Cloud builds                                            |
| Apple Developer Program membership    | developer.apple.com                                               | Device builds, TestFlight                               |
| Google Play Console account           | play.google.com/console                                           | Android testing tracks                                  |
| Supabase project                      | supabase.com                                                      | Real sign-in, storage, card reading                     |
| Gemini API key                        | Google AI Studio                                                  | Card reading (edge function secret)                     |
| RevenueCat project and store products | app.revenuecat.com                                                | Subscriptions                                           |
| Legal URLs                            | `src/constants/brand.ts`                                          | Store listings, paywall                                 |

## 1. Backend (staging project first)

Use a separate Supabase project for testing. Never point a test build at the production project.

```bash
bunx supabase link --project-ref <staging-ref>
bunx supabase db push
bunx supabase secrets set GEMINI_API_KEY=<key>
bunx supabase secrets set REVENUECAT_SECRET_KEY=<secret key> REVENUECAT_WEBHOOK_AUTH="Bearer <random>"
bunx supabase functions deploy read-scorecard
bunx supabase functions deploy delete-account
bunx supabase functions deploy revenuecat-webhook --no-verify-jwt
```

- In RevenueCat, add a webhook to
  `https://<staging-ref>.supabase.co/functions/v1/revenuecat-webhook` with the same Authorization
  value as `REVENUECAT_WEBHOOK_AUTH`.
- Server-side event limits are **off** by default (`billing_settings.enforce_event_limit`). Turn
  them on only after the webhook is delivering, or paying users get blocked:
  `update public.billing_settings set enforce_event_limit = true;`
- Run the database suite against a throwaway local Postgres before every migration push:
  `PGHOST=... PGUSER=... bash supabase/tests/run.sh`.

## 2. Development builds

iOS simulator (Mac with Xcode):

```bash
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
bunx expo prebuild -p ios
bun run ios -- --device "iPhone 17 Pro"
```

iOS device or no working Xcode (Expo account):

```bash
eas build -p ios --profile development-device
```

Android emulator (Android Studio) or device:

```bash
bunx expo prebuild -p android
bunx expo run:android
# or in the cloud
eas build -p android --profile development
```

Then `bun run dev` for Metro. JS changes never need a rebuild.

## 3. What to test, and where

The simulator cannot use the camera, liquid glass or purchases. Everything marked "device" needs
real hardware.

| Area                | Test                                                                                    | Where          |
| ------------------- | --------------------------------------------------------------------------------------- | -------------- |
| Onboarding and auth | Apple sign-in, Google sign-in, email link, sign out, sign back in                       | Device (Apple) |
| Club setup          | Create a club, copy invite code, join from a second account                             | Simulator      |
| Camera              | Permission prompt wording, deny then allow from Settings, torch, several cards in a row | Device         |
| Photo import        | Choose 10 photos at once, including a duplicate                                         | Either         |
| AI consent          | First capture shows the Gemini notice; "Not now" blocks; agreeing remembers             | Either         |
| Offline capture     | Airplane mode, photograph 3 cards, kill the app, relaunch online: all 3 are read once   | Device         |
| Slow network        | Network Link Conditioner "3G": uploads finish, no duplicate cards                       | Device         |
| Card reading        | 18-hole and 9-hole cards, two to four players, messy handwriting, a wrong written total | Device         |
| Review              | Fix a flagged hole, match an unmatched name, confirm, leave with unsaved changes        | Either         |
| Exports             | Each CSV opens in Numbers or Excel and shares to Mail and Files                         | Device         |
| Golf League Tracker | Import the GLT CSV into a test league (see `docs/integrations.md`)                      | Web (GLT)      |
| Finalize            | Photos deleted from storage, scores kept, reopen works                                  | Either         |
| Subscriptions       | Purchase, restore, cancel in sandbox; webhook updates `subscriber_entitlements`         | Device         |
| Account deletion    | From Settings and from the paywall: photos gone from storage, auth user gone            | Either         |
| Accessibility       | VoiceOver / TalkBack through capture, review and export; largest Dynamic Type size      | Device         |
| Android back        | Hardware back on review with unsaved edits asks before leaving                          | Android        |

## 4. TestFlight and Play internal testing

Only after the owner approves a release candidate.

```bash
eas build -p ios --profile production
eas submit -p ios --profile production       # uploads to TestFlight, does not release
eas build -p android --profile production
eas submit -p android --profile production   # choose the internal testing track
```

- `production` builds auto-increment the build number. Bump `version` in `app.json` for every
  release that changes native code; `runtimeVersion` follows it, so OTA updates never reach a binary
  that cannot run them.
- Internal TestFlight testers need no review. External testers need a short beta review.
- On Google Play, a new personal developer account must run a closed test with at least 12 testers
  for 14 days before it can apply for production access. Plan for that lead time.

## 5. Updates without a store release

JS-only fixes can ship over the air to the matching runtime:

```bash
eas update --channel preview --message "<what changed>"
```

Never push an update to the `production` channel without approval, and never for a change that
touches native code, `app.json` or plugins.
