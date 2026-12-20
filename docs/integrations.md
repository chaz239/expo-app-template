# Scoring software and handicap integrations

What RoundSnap can hand to each system today, what each vendor officially offers, and what is
still unverified. Researched December 2026 from the vendors' own public documentation. Nothing
here assumes an API exists unless the vendor documents it publicly. Re-check before you build on
any of it: these products change their programmes without notice.

## Summary

| System              | What RoundSnap does today                                       | Official integration route                                     | Status                                               |
| ------------------- | --------------------------------------------------------------- | -------------------------------------------------------------- | ---------------------------------------------------- |
| Golf League Tracker | `Golf League Tracker import` CSV (first name, last name, holes) | Import Scores from Excel or CSV in the web app                 | Built. Needs one real import test with a GLT account |
| Golf Genius         | `Enter Scores sheet` for keying scores in card order            | API v2: read endpoints plus writes for events and rosters only | No score write API documented. Keep the sheet        |
| BlueGolf            | `Hole by hole CSV` and `Enter Scores sheet`                     | None public                                                    | Manual entry or CSV, depending on the club's plan    |
| GHIN (USGA)         | `Handicap posting sheet` with adjusted gross and differentials  | No public posting API. Posting is done through licensed apps   | Keep the sheet; players or the club post in GHIN     |

## Golf League Tracker

Source: Golf League Tracker help, "Importing data"
(`golfleaguetracker.com/glthome/cms/help/how-to/importing-data`).

What the documentation states:

- Players, schedules and historical scores can be imported from Excel or CSV.
- Column order does not matter. During import the organizer maps each column to a field.
- Players need **First Name** and **Last Name** as separate fields.
- Historical score imports match players by name, and names must match the existing players
  **exactly**. There is an option to add players that do not exist yet.

What RoundSnap produces (`golf-league-tracker` in `src/features/scoring/exports.ts`):

```
First Name,Last Name,Date,Course,Tee,Holes,H1,...,H9|H18,Gross
Patricia,Kim,2027-06-08,Maple Moor,White,18,5,5,4,6,...,90
```

- Names come from the matched roster player, so they match GLT exactly when the RoundSnap roster
  is spelled the same way as the GLT roster. Unmatched rows fall back to the name as read from the
  card, which may not match: review unmatched names before export (the review screen flags them).
- "Last, First" and suffixes ("Okafor Jr.") are split correctly; see `splitName` and its tests.
- Dates are ISO `YYYY-MM-DD`. Confirm the GLT import accepts that format for your account's locale,
  or change the date column in the mapping step.

Still to verify (needs a GLT account, so not done here):

- [ ] Run one real import into a test league and record the exact field names GLT offers in its
      mapping step. If they differ from the RoundSnap headers, rename the headers to match so the
      mapping is automatic.
- [ ] Confirm whether GLT wants hole scores or only a gross for historical scores.

## Golf Genius

Source: Golf Genius API v2 documentation (`golfgenius.com/api/v2/docs`) and Golf Genius help
articles on integrations.

What is documented:

- API v2 read endpoints take an API key in the path: seasons, categories, directories, master
  roster, events, event rosters, rounds, courses and tees, tee sheets, scores and results.
- Write endpoints (Bearer key) exist for events, rounds, divisions, roster members and pairing
  groups.
- **No endpoint for writing scores is documented.** Third-party score entry partners (for example
  Gallus Golf) exist, but through partner arrangements that are not public.

What this means for RoundSnap:

- Keep the `Enter Scores sheet`: card by card, in pairing order, for keying into Golf Genius.
- A realistic, documented next step is **reading**: with the club's own API key, import the master
  roster (names and GHIN numbers) and pairings into RoundSnap so names match before cards are read.
  The key would have to live in an edge function secret per club, never in the app.
- Pushing scores into Golf Genius needs a partner agreement with Golf Genius. Ask them directly
  before building anything; do not reverse-engineer the web app.

## GHIN and handicap posting

Sources: USGA Rules of Handicapping and the USGA's published 2024 nine-hole update.

What is documented:

- There is no public GHIN posting API. Club software and apps that "post to GHIN" do so as
  licensed partners of the USGA or an allied golf association.
- Players can post in the GHIN app or website, and clubs can post through their licensed club
  software or a kiosk.

What RoundSnap produces (`handicap-posting`):

- Player, GHIN number, date, course, tee, holes, Course Rating, Slope, Handicap Index, Course
  Handicap, gross, adjusted gross (net double bogey, or par + 5 per hole for players without an
  index) and the score differential, with a **Differential Basis** column (`18-hole` or `9-hole`).
- Maths, in `src/features/scoring/handicap.ts`, all unit tested:
  - Course Handicap (18 holes) = Handicap Index × (Slope ÷ 113) + (Course Rating − par), rounded.
  - Course Handicap (9 holes) = (Handicap Index ÷ 2) × (9-hole Slope ÷ 113) + (9-hole Course
    Rating − 9-hole par), rounded.
  - Net double bogey cap per hole = par + 2 + strokes received on that hole.
  - 18-hole differential = (113 ÷ Slope) × (adjusted gross − Course Rating − PCC), to one decimal.
  - 9-hole differential = (113 ÷ 9-hole Slope) × (9-hole adjusted gross − 9-hole Course Rating −
    0.5 × PCC). GHIN then combines it with an **expected score** for the player's index to make the
    18-hole differential that counts. The USGA does not publish the expected-score table, so
    RoundSnap exports the 9-hole value and labels it; it never invents the 18-hole equivalent.
- PCC (playing conditions calculation) is computed by GHIN after the day's scores are in, so the
  export uses PCC = 0 and the differential can differ slightly from what GHIN shows.

Open questions for the club's handicap committee or allied association:

- [ ] Plus-handicap rounding. RoundSnap rounds half away from zero (a Course Handicap of +0.5
      becomes +1). Confirm this matches your association's practice.
- [ ] Whether the club wants RoundSnap to show the differential at all, given PCC.

## Not covered

- BlueGolf, Golf Genius score write-back and GHIN posting all need vendor relationships. None of
  them may be integrated by scraping or automating their web apps.
