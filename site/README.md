# RoundSnap legal and support site

Static pages for the App Store and Google Play listings, to be hosted at `https://roundsnap.app`.
Plain HTML and one stylesheet, no build step, so any static host works.

| Page                  | Live URL                                    | Store field                                                    |
| --------------------- | ------------------------------------------- | -------------------------------------------------------------- |
| `index.html`          | `https://roundsnap.app/`                    | App Store Connect **Support URL**                              |
| `privacy.html`        | `https://roundsnap.app/privacy.html`        | App Store **Privacy Policy URL**, Play **Privacy policy**, app |
| `terms.html`          | `https://roundsnap.app/terms.html`          | Subscription terms (App Store description or EULA), app        |
| `delete-account.html` | `https://roundsnap.app/delete-account.html` | Play Console **Data safety, Delete account URL**               |

The app already links to the privacy and terms URLs above and to `support@roundsnap.app`
(`src/constants/brand.ts`), so the pages must be live at exactly these paths before a store build.

The privacy policy and terms are drafts written from what the app actually does. They have not
been reviewed by a lawyer. Have them reviewed before launch.

## Filled in

| Detail                    | Value                                                       |
| ------------------------- | ----------------------------------------------------------- |
| Company                   | RoundSnap LLC (also used as the Google Play developer name) |
| Support and privacy email | support@roundsnap.app                                       |
| Governing law             | State of New York, United States                            |
| Refunds                   | Handled by Apple and Google under their store policies      |
| Backup retention          | 30 days                                                     |
| Analytics retention       | 12 months                                                   |
| Emailed deletion requests | Handled within 30 days                                      |
| Free allowance            | One event (matches `brand.freeEvents`)                      |
| Launch region             | United States; the privacy page covers US state rights      |

## Still blank

Marked `[[LIKE_THIS]]` and highlighted in yellow on the page. None should remain when the pages go
live; search for `[[`.

| Placeholder              | Where          | What to put                                                          |
| ------------------------ | -------------- | -------------------------------------------------------------------- |
| `COMPANY_POSTAL_ADDRESS` | privacy        | RoundSnap LLC's mailing address. Not provided yet                    |
| `EFFECTIVE_DATE`         | privacy, terms | Date the pages go live                                               |
| `RESPONSE_TIME`          | index          | Support reply time you can keep to                                   |
| `SUPABASE_REGION`        | privacy        | Region of the production Supabase project, once created              |
| `POSTHOG_REGION`         | privacy        | US or EU PostHog cloud, or remove the row if analytics stay off      |
| `GEMINI_TERMS`           | privacy        | Link to the Gemini API terms for the tier you use (paid recommended) |
| `LIABILITY_REVIEW`       | terms          | Lawyer-reviewed liability wording, then delete the marker            |

Deferred until an EU or UK launch: GDPR lawful bases, international transfers and an EU or UK
representative. The privacy page currently says RoundSnap is offered in the United States.

## Hosting on roundsnap.app

Prerequisites, in this order:

1. Register `roundsnap.app`. `.app` domains are HTTPS only (HSTS preloaded), so the host must serve
   TLS; all the options below do this automatically.
2. Set up email for `support@roundsnap.app` (for example with your domain registrar's forwarding,
   Google Workspace or Fastmail) and send yourself a test message. Store review and deletion
   requests go there.

Then pick one static host. Each is a few minutes of setup and has a free tier.

**Cloudflare Pages** (simplest if the domain is on Cloudflare)

1. Pages, Create a project, connect `chaz239/expo-app-template` (or upload the `site/` folder
   directly).
2. Production branch `main`, build command empty, build output directory `site`.
3. Custom domains, add `roundsnap.app`. Cloudflare adds the DNS record and certificate.

**Netlify**

1. Add new site, import from GitHub, choose the repository.
2. Base directory `site`, build command empty, publish directory `site`.
3. Domain management, add `roundsnap.app` and follow the DNS instructions.

**GitHub Pages** (needs a public repository or a paid plan for a private one)

1. Repository Settings, Pages, deploy from a branch, or a small workflow that publishes `site/`.
2. Custom domain `roundsnap.app`, add the DNS records GitHub shows, tick Enforce HTTPS.

Deploying from `main` means the pages go live only when this branch is merged. To publish earlier,
point the host at the `claude/zen-noether-jxvc7o` branch or upload `site/` by hand.

After the pages are live:

1. Open all four URLs on a phone and check the links between them and the email buttons.
2. Enter the URLs in App Store Connect, Play Console and, if you use the hosted paywall, the
   RevenueCat paywall settings.
3. Keep the pages in step with the app. If you add a data type or a provider, or change retention,
   update `privacy.html` and the App Privacy and Data safety answers together.

## Known gap

`delete-account` removes the account, owned clubs, photos and the subscription record, but not
PostHog analytics events. The pages say so. To make deletion complete, add a PostHog person
deletion call to `supabase/functions/delete-account` (needs a PostHog personal API key as a
function secret) and then update both pages.
