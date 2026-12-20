# ScoreDesk legal and support site

Static pages for the App Store and Google Play listings. Plain HTML and one stylesheet, no build
step, so any static host works.

| Page                  | Store field                                                        |
| --------------------- | ------------------------------------------------------------------ |
| `index.html`          | App Store Connect **Support URL**                                  |
| `privacy.html`        | App Store **Privacy Policy URL**, Play **Privacy policy**, paywall |
| `terms.html`          | Subscription terms (App Store description or EULA field), paywall  |
| `delete-account.html` | Play Console **Data safety, Delete account URL**                   |

The privacy policy and terms are drafts written from what the app actually does. They have not
been reviewed by a lawyer. Have them reviewed before launch.

## Placeholders to fill in

Every unknown is marked `[[LIKE_THIS]]` and highlighted in yellow on the page. Search for `[[` and
replace each one; none should remain when the pages go live.

| Placeholder                              | Where                   | What to put                                                          |
| ---------------------------------------- | ----------------------- | -------------------------------------------------------------------- |
| `COMPANY_LEGAL_NAME`                     | privacy, terms          | The legal entity or person publishing the app                        |
| `COMPANY_POSTAL_ADDRESS`                 | privacy                 | Postal address (required for EU and UK users)                        |
| `DEVELOPER_NAME_AS_SHOWN_ON_GOOGLE_PLAY` | delete-account          | Exactly the developer name on the Play listing                       |
| `PRIVACY_EMAIL`                          | privacy, delete-account | Inbox for privacy and deletion requests                              |
| `SUPPORT_EMAIL`                          | index, terms            | Support inbox (can be the same address)                              |
| `RESPONSE_TIME`                          | index                   | Support reply time you can keep to                                   |
| `EFFECTIVE_DATE`                         | privacy, terms          | Date the pages go live                                               |
| `SUPABASE_REGION`                        | privacy                 | Region of the production Supabase project                            |
| `POSTHOG_REGION`                         | privacy                 | US or EU PostHog cloud, or remove the row if analytics stay off      |
| `GEMINI_TERMS`                           | privacy                 | Link to the Gemini API terms for the tier you use (paid recommended) |
| `BACKUP_RETENTION`                       | privacy, delete-account | How long Supabase backups keep deleted data on your plan             |
| `ANALYTICS_RETENTION`                    | privacy, delete-account | PostHog retention for your plan                                      |
| `DELETION_SLA`                           | delete-account          | How fast you handle emailed deletion requests                        |
| `FREE_ALLOWANCE`                         | terms                   | Free tier wording (currently one event, `brand.freeEvents`)          |
| `REFUND_NOTE`                            | terms                   | Statutory refund wording for your jurisdiction, or remove            |
| `LIABILITY_REVIEW`                       | terms                   | Lawyer-reviewed liability wording                                    |
| `GOVERNING_LAW`                          | terms                   | Governing law and courts                                             |
| `JURISDICTION_SECTION`                   | privacy                 | GDPR lawful bases, transfers, EU or UK representative if required    |

## After hosting

1. Put the live URLs in `src/constants/brand.ts` (`legal.privacyUrl`, `legal.termsUrl`) and the
   support address in `legal.supportEmail`. They are still `example.com` placeholders.
2. Enter the same URLs in App Store Connect, Play Console and, if you use the hosted paywall, the
   RevenueCat paywall settings.
3. Keep the pages in step with the app. If you add a data type, a provider or change retention,
   update `privacy.html` and the App Privacy and Data safety answers together.

## Known gap

`delete-account` removes the account, owned clubs, photos and the subscription record, but not
PostHog analytics events. The pages say so. To make deletion complete, add a PostHog person
deletion call to `supabase/functions/delete-account` (needs a PostHog personal API key as a
function secret) and then update both pages.
