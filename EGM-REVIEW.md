# Goldfish Review Report

**Target:** `/home/stefan/top100/PLAN.md` (`1-165`)
**Date:** 2026-11-28 · **Mode:** REVIEW · **PLAN.md was not edited.**

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-structural` (feature-spec standard) | completed |
| `egm-style` | completed |
| `egm-comprehension` | completed |
| `egm-design` (architecture plus visual direction) | completed |
| `egm-zoom-out` (zoom-out standard) | completed |
| `egm-implementation-readiness` (implementation-readiness standard) | completed |
| `egm-inventive-catalyst` | completed |
| `egm-codebase-details` | not applicable (there is no code) |

**Severity breakdown after deduplication:** 4 Blockers, 15 Major, 10 Nits.

**Overall verdict:** the product brief is strong and the live data check is real evidence. As a build plan it is **not ready**. The biggest risk is the daily snapshot history. Once the stargazer endpoints are restricted, it is the only history the site will ever have, and the plan as written can lose it or corrupt it from day one: the schema cannot hold the ranks, there is no atomic publish, and the scheduled workflow can stop without anyone noticing. Fix Blockers 1 to 3 before the first daily run.

**Unverified claims (several reviewers flagged these, nobody checked them live):**
- GitHub disables scheduled workflows in public repos after 60 days with no repo activity.
- Vercel Hobby is for non-commercial use only.
- Supabase's pause timer counts database writes.
- GH Archive and ClickHouse's `github_events` dataset are still available.

Confirm each against current docs.

---

## Prioritized Findings (Blockers -> Major -> Nits)

### B1. The snapshot schema cannot hold the ranks the site shows - Severity: Blocker
* **Reviewer Lens:** `design`, `implementation-readiness`, `structural`, `comprehension`, `style`
* **Affected Scope:** Lines 71-75 and 94 (How the data flows, item 2)
* **Discrepancy Description:** `snapshots` has one "overall rank" and one "language rank". The site needs several ranks per repo per day: 12-month, 30-day, per-language, and possibly 30-day per-language. Other gaps:
  - no primary keys, types, unique constraints, foreign keys or indexes;
  - nothing says that `repos.id` is GitHub's numeric id, so a rename splits the history;
  - no upsert rule for re-running a day;
  - no `run_id` link;
  - no table for the hide list or for flags;
  - rank meaning is undefined: search results sorted by stars can shift between result pages, which produces duplicates or gaps.
* **Rationale & Recommendation:** missed or wrong history cannot be backfilled, so this has to be right before day one. Write the DDL into the plan:
  - `repos(id bigint pk = GitHub id, full_name, ...)`, refreshed daily;
  - `snapshots(snap_date, repo_id, run_id, stars, forks, open_issues)`, pk `(snap_date, repo_id)`;
  - `ranks(snap_date, list_key, repo_id, rank)`, pk `(snap_date, list_key, repo_id)`, with `list_key` values such as `12m`, `30d`, `12m:lang:rust`;
  - `hidden_repos(repo_id, reason, hidden_at)`.

  The job computes ranks itself: merge all result pages, dedupe by id, sort by stars descending then id ascending, and number the rows. Writes use `ON CONFLICT ... DO UPDATE`. If storage moves to JSON (see M1), the same keys apply to the JSON fields.

### B2. "Good run" is undefined and publishing is not atomic - Severity: Blocker
* **Reviewer Lens:** `design`, `implementation-readiness`, `inventive-catalyst`, `comprehension`, `style`
* **Affected Scope:** Lines 76-77
* **Discrepancy Description:** a run that dies after 12 of 35 calls leaves part of a day in the tables, and any build that reads "latest date" will publish it. A run can also succeed technically and still return bad data, for example `incomplete_results: true`, short pages, or a sudden reshuffle.
* **Rationale & Recommendation:** tag every write with `run_id`. Publish only when all of these pass:
  - every call returned 200;
  - `incomplete_results` was false on every page;
  - each list has the expected number of rows (1,000 or 100);
  - the top 100 overlaps yesterday's by roughly 80% or more;
  - no star count fell more than X% without a reason.

  Then set one `published_run_id` pointer and have pages read only through it. If a check fails, record the reason on the run, keep yesterday's data, and show "data held: <reason>". Allow a manual override.

### B3. The scheduled job can stop silently - Severity: Blocker
* **Reviewer Lens:** `inventive-catalyst`, `zoom-out`, `implementation-readiness`, `design`
* **Affected Scope:** Lines 67, 77, 83; Risks (133-138)
* **Discrepancy Description:** GitHub disables scheduled workflows in public repos after 60 days with no repo activity (unverified, see above). The job writes only to Supabase, so it creates no repo activity, and the cron stops around month two. Cron runs at the top of the hour around midnight UTC are also often delayed or dropped. Because of the "show the last good data" fallback, the site goes stale without anyone being told.
* **Rationale & Recommendation:**
  - Have the job commit each day's data to the repo. This also solves M1 and M2.
  - Schedule at an odd minute, for example `17 1 * * *`, and add `workflow_dispatch`.
  - Add a staleness watchdog: if there has been no good run for 36 hours, open an issue or send an email, and show a "data is N days old" banner after 48 hours.

### B4. No metric or flag definitions for numbers the public will see - Severity: Blocker
* **Reviewer Lens:** `implementation-readiness`, `comprehension`, `design`, `style`, `inventive-catalyst`
* **Affected Scope:** Lines 62, 88-91, 98, 120
* **Discrepancy Description:**
  - Stars per day has no formula. A repo that is 1 day old divides by roughly zero and tops the sort. It is also a lifetime average, yet line 120 sells it as "rising now".
  - The 7-day and 30-day gains do not say what happens when a day is missed, or when a repo was not tracked 7 days ago.
  - The fork-ratio and spike flags ("far above the norm") have no thresholds.
  - None of this can be built or tested, and it undercuts the "honest data" claim.
* **Rationale & Recommendation:** write the formulas into the plan and onto the method page:
  - `age_days = max(1, UTC days since created_at)`. Display stars per day only when age is 3 days or more, or use `max(age, 3)`. Label it "lifetime average".
  - `gain_7d = stars(d) - stars(d-7)`, matched by date. If the repo was created inside those 7 days, the gain is its current stars. If it existed but was untracked, show "new to list", not a number. No interpolation.
  - Fork flag: forks/stars above the 99th percentile of today's 12-month top 1,000 **and** above 0.5.
  - Spike flag: one day's gain above `max(5 x median of the previous 14 days, 2,000)`, and only once 14 snapshots exist.

  Flag wording stays neutral ("unusual fork ratio"), never "suspicious" or "farmed".

### M1. Supabase is probably unnecessary: commit JSON to the repo instead - Severity: Major
* **Reviewer Lens:** `zoom-out`, `inventive-catalyst` (the `design` and `implementation-readiness` reviewers assumed Supabase stays)
* **Affected Scope:** Lines 71-76, 82, 111, 115
* **Discrepancy Description:** pages are static, so Postgres is only ever read at build time. Keeping it brings a third service, two keys, RLS, a deploy-hook secret, the free-tier pause risk and a 500 MB ceiling. The only reason given is "your usual". The data is small: about 100-150 KB of JSON a day, about 50-70 MB a year before git compression.
* **Rationale & Recommendation:** use the git-scraping pattern. The Action validates the run and then commits `data/latest.json` plus `data/snapshots/YYYY-MM-DD.json`. Vercel's git integration rebuilds on the push. This one change:
  - fixes B3, because each commit is repo activity;
  - removes the rebuild hook (M2);
  - makes "last good data" automatic, because a failed run commits nothing;
  - gives a public, diffable audit trail and a backup.

  Bring Postgres back only for a live API product. **Reviewer disagreement:** the design and implementation-readiness reviewers kept Supabase and recommended ISR with a revalidate route. If you keep Supabase, follow M2 and M6.

### M2. The rebuild trigger, page count and secrets are unspecified - Severity: Major
* **Reviewer Lens:** `implementation-readiness`, `design`, `structural`
* **Affected Scope:** Lines 76, 81, 92-94
* **Discrepancy Description:** "Tells the site to rebuild" could mean a deploy hook (a full redeploy of `main`, which a broken commit can block) or ISR revalidation. A full rebuild covers about 15 language pages, every topic page and up to about 3,000 repo pages every day. No secret is named.
* **Rationale & Recommendation:**
  - With JSON (M1), push-to-deploy is the trigger. Pre-render `/`, `/30d`, the language pages and the method page. Render repo and topic pages on first request (`dynamicParams`) and cache them.
  - With Supabase, use a POST to `/api/revalidate` with an `x-revalidate-secret` header, calling `revalidateTag('run')`.
  - List every secret and where it lives. GitHub: `GH_SEARCH_TOKEN`, plus the Supabase service key or the revalidate secret. Vercel: read credentials only.

### M3. The 30-day view promises per-language rankings that are never fetched, and topic pages and risers have no stated window - Severity: Major
* **Reviewer Lens:** `structural`, `comprehension`, `style`, `design`, `implementation-readiness`
* **Affected Scope:** Lines 60, 69, 88-93
* **Discrepancy Description:**
  - Line 88 says the 30-day view "keeps every filter", but per-language queries run only for 12 months. A 30-day language filter is therefore the "filtered slice" that line 60 says the design avoids.
  - Risers and topic pages say "top 1,000" without saying which window.
  - The "15 main languages" are not named, and the handling of "no language" is not defined.
  - The home language filter and the language pages duplicate each other.
* **Rationale & Recommendation:**
  - Either add the 15 queries for the 30-day window (50 calls in total, about 2 minutes), or label 30-day language views as a slice.
  - Name the 15 languages, or give a rule (for example, the top 15 in the 12-month top 1,000, recomputed monthly).
  - Make the language filter a link to `/lang/rust` and `/30d/lang/rust`.
  - State the window for each of risers, topic pages and CSV.
  - Give the minimum repo count for a topic page to exist.

### M4. Where filtering and search run on static pages is undefined - Severity: Major
* **Reviewer Lens:** `inventive-catalyst`, `design`, `implementation-readiness`, `comprehension`
* **Affected Scope:** Lines 81, 88-90
* **Discrepancy Description:** window x language x topic x owner type x 4 sorts x free-text search cannot all be prerendered. The likely fallback is browser queries to Supabase with the anon key, which loads the free tier and exposes the database.
* **Rationale & Recommendation:** ship one compact JSON file per window as a static asset (top 1,000 plus the per-language union, roughly 100-300 KB gzipped). Filter, sort and search in the browser, and keep filter state in the URL (`useSearchParams` inside Suspense). Public pages then never touch the database.

### M5. Query details: window boundaries, call count, pagination, retries and token - Severity: Major
* **Reviewer Lens:** `implementation-readiness`, `style`, `design`, `comprehension`, `zoom-out`
* **Affected Scope:** Lines 9, 17, 36, 59-61, 67-70
* **Discrepancy Description:**
  - 10 + 10 + 15 = 35 calls, not "about 40".
  - The 30-day start is never stated as a rule.
  - Whether the boundary is inclusive or exclusive, and in which timezone, is unstated.
  - "Minus 365 days" does not equal "first birthday" across Feb 29 (2028).
  - There is no retry or backoff rule, and secondary rate limits are not handled.
  - The token is not named.
* **Rationale & Recommendation:**
  - `today` is the UTC date at job start. Starts are today minus 1 year (calendar) and today minus 30 days. Query `created:>{start}`, and state on the method page that the boundary day is excluded.
  - State the exact call count (35, or 50 with M3) and a pace of one call every 2.5 seconds.
  - Retry 403, 422 and 5xx responses up to 3 times, honouring `Retry-After` and `x-ratelimit-reset`, then fail the run.
  - Use a fine-grained PAT with no scopes, stored as `GH_SEARCH_TOKEN`.

### M6. Security is missing from Risks: keys, RLS and the hook URL - Severity: Major
* **Reviewer Lens:** `structural`, `implementation-readiness`, `design`
* **Affected Scope:** Lines 82, 133-138
* **Discrepancy Description:** there is no such thing as a "read-only key". The anon key is public and is only safe once RLS is on, and tables created by migrations may not have RLS enabled. The deploy-hook URL also lets anyone who has it trigger rebuilds. None of this appears in Risks.
* **Rationale & Recommendation:**
  - If Supabase stays, run `ENABLE ROW LEVEL SECURITY` on every table, add SELECT-only policies for anon, and add no write policies.
  - Keep the service-role key only in Actions secrets.
  - Prefer server-side reads so no key reaches the browser.
  - Turn Risks into a table (risk, type, likelihood, mitigation). Move in the risks scattered elsewhere: lines 59, 63 and 77, and the pause and terms notes at line 115.

### M7. Vercel Hobby conflicts with the money plan - Severity: Major
* **Reviewer Lens:** `inventive-catalyst`, `design`, `style`, `comprehension`, `implementation-readiness`
* **Affected Scope:** Lines 110, 115, 124-131, 150
* **Discrepancy Description:** Hobby is generally for non-commercial use (unverified). Sponsors, a paid API and use as an agency calling card are commercial. Line 115 hides this caveat behind a double negative, and it is not tied to decision 2. Reselling GitHub-derived data (line 130) also needs a check against GitHub's API terms.
* **Rationale & Recommendation:** add to decision 2: "move to Pro before the first sponsor", or host the static site on a host whose free tier allows commercial use. Add a check of GitHub's API terms before any paid export.

### M8. The v1 scope is about three products, and growth features are scheduled before their data exists - Severity: Major
* **Reviewer Lens:** `zoom-out`, `comprehension`, `style`, `structural`, `implementation-readiness`
* **Affected Scope:** Lines 86-98, 140-145
* **Discrepancy Description:**
  - Build step 2 ships 5 page types, search, 3 filters, 4 sorts and 4 flags together.
  - On day one, these features have nothing to show: the 7-day column, repo charts, rank history and the spike flag.
  - Step 3 says 7 days, but 30-day risers need 30.
  - "Leaving soon" has no date rule.
  - Nothing says what happens to repo pages once a repo leaves every list.
* **Rationale & Recommendation:**
  - v1 is: the home list, the 12m/30d switch, the language filter, the method page, stars per day, and the archived, no-description and fork-ratio flags.
  - Defer the rest until its data or demand exists. Use `prefers-color-scheme` instead of a toggle at first.
  - Split step 3 into "7-day gains at day 7" and "30-day risers at day 30".
  - Leaving soon means `created_at <= today - 351 days`.
  - **Start the data job now**, even if the site comes weeks later: every day it is not running is history lost.

### M9. No file list, dependencies, acceptance criteria or test plan - Severity: Major
* **Reviewer Lens:** `implementation-readiness` (rated Blocker under its standard), `structural`, `zoom-out`
* **Affected Scope:** Lines 79-84, 140-145
* **Discrepancy Description:**
  - The job's language and runtime, the Next.js version and router, the libraries, the workflow file name and the migration location are all unstated.
  - "Run for a few days to prove it" cannot be checked.
  - There is no definition of done.
* **Rationale & Recommendation:**
  - Add a Files section, for example `.github/workflows/daily.yml`, `scripts/fetch.ts`, `lib/metrics.ts` and the `app/...` routes, with pinned dependencies.
  - Give each step pass/fail criteria. For step 1: 7 consecutive good runs, no duplicate `(repo_id, date)`, and a rerun changes nothing.
  - Add unit tests for: age on day 0, a missing d-7 snapshot, the window boundary, paging dedupe, and flag thresholds.

### M10. No Alternatives Considered section - Severity: Major
* **Reviewer Lens:** `structural` (rated Blocker under the feature-spec standard)
* **Affected Scope:** Whole document; line 83 is the only alternative named
* **Discrepancy Description:** real choices have no rejected options recorded:
  - REST search vs GraphQL vs GH Archive;
  - own snapshots vs stargazer endpoints;
  - full rebuild vs ISR;
  - Supabase vs JSON;
  - per-language queries vs slicing.
* **Rationale & Recommendation:** add the section after Stack, one row per decision (option, why rejected, trade-off). Move the line 63 and line 83 rationale into it.

### M11. No Goals / Non-goals section, and the purpose is split - Severity: Major
* **Reviewer Lens:** `structural`, `zoom-out`
* **Affected Scope:** Lines 7-13, 117-131
* **Discrepancy Description:**
  - There are no explicit non-goals: no backfill, no accounts, no public API in v1, forks excluded.
  - The plan never says whether the site is mainly a traffic product or a calling card. That decides whether polish or breadth comes first.
* **Rationale & Recommendation:** add "Goals and non-goals" directly after The idea, with a one-line definition of v1 done. Move "Why it can stand out" up next to it.

### M12. The differentiation claims are thinner than they read - Severity: Major
* **Reviewer Lens:** `zoom-out`, `style`
* **Affected Scope:** Lines 13, 117-122
* **Discrepancy Description:**
  - Git Stars already covers 30 days, so "no other site shows both" really means "the 12-month window is new".
  - Anyone can run the same search URL.
  - Velocity needs history.
  - A possibly farmed #1 undercuts "honest data".
  - "Nothing public does this" rests on three sites checked.
* **Rationale & Recommendation:**
  - Reword the pitch to what holds: a rolling 12-month window, your own growing daily history, and visible flags.
  - Write "none of the sites checked (linked)".
  - Decide before launch how flagged repos appear in the default view (dimmed, or able to be sorted out).

### M13. Open decisions are written as settled features - Severity: Major
* **Reviewer Lens:** `structural`, `comprehension`, `style`, `implementation-readiness`
* **Affected Scope:** Lines 97-98, 128, 145, 147-153
* **Discrepancy Description:**
  - Decision 4 (archived) is already decided at line 98.
  - Decision 5 (digest) is already a feature, a build step and the first revenue stream.
  - The technical decisions (B1-B4, M1-M5) are missing from the list.
  - The list does not say which decision blocks which step. For example, decision 3 blocks step 1.
* **Rationale & Recommendation:** mark dependent features "pending decision N" and give every decision a recommended default. Add the technical decisions and their dependencies.

### M14. The design section is too conservative for the owner's goal, and airy rows fight a dense 100-row list - Severity: Major
* **Reviewer Lens:** `design` (owner requirement), `inventive-catalyst`, `comprehension`
* **Affected Scope:** Lines 100-102
* **Discrepancy Description:**
  - "Hannam aesthetic" is undefined.
  - No fonts or colour values are given.
  - Generous whitespace and a 9-column, 100-row table pull against each other, worst on mobile.
  - It does not read as a late-2026 developer tool.
* **Rationale & Recommendation:** replace it with the "Instrument panel" direction in the Recommended Design Direction section below.

### M15. Inventive options: separate discovery from measurement, and backfill history - Severity: Major (optional, high value)
* **Reviewer Lens:** `inventive-catalyst`
* **Affected Scope:** Lines 59, 63, 67-73, 137
* **Discrepancy Description:**
  - Search does two jobs: finding repos and counting their stars. Its counts lag the live numbers.
  - A repo that drops out of the top 1,000 for one day gets a gap in its history, and then a fake gain when it returns.
  - Velocity is blank for 7 to 30 days after launch.
* **Rationale & Recommendation:**
  - (a) Use search only to grow a "tracked set" of every repo seen inside the window. Refresh star counts through GraphQL `nodes(ids:)` in batches of 100. That uses a separate budget of 5,000 points an hour.
  - (b) A one-off GH Archive WatchEvent backfill could launch the site with gains and charts on day one. WatchEvent records stars but not unstars, so scale the counts to today's live total and disclose the backfill on the method page.
  - (c) Optional: slice the window into months to get past the 1,000-result cap, so risers can come from outside the top 1,000.

  Check the availability of each source before committing to it.

### N1. Undefined names - Severity: Nit
* **Reviewer Lens:** `comprehension`, `style`, `structural`
* **Affected Scope:** Lines 5, 13, 102, 131
* **Recommendation:** define and link on first use: Git Stars, OSS Insight, AHA, Client Studio, EGM, Hannam. Add the competitors to Sources. The AHA and Client Studio item is opaque until these are defined.

### N2. The live-run findings sit under the 30-day heading, and their population is unstated - Severity: Nit
* **Reviewer Lens:** `structural`, `comprehension`
* **Affected Scope:** Lines 51-63
* **Recommendation:** move lines 53-63 into their own H2 and start them with "Within the 12-month top 100:". Note that the language counts add up to 83 of 100.

### N3. Terms with two meanings - Severity: Nit
* **Reviewer Lens:** `style`, `implementation-readiness`
* **Affected Scope:** Lines 55-56, 59, 62, 72, 89
* **Recommendation:**
  - "Page" means both an API result page and a site page. Use "batch of 100" for the API meaning.
  - "Forks" means both forked repos and fork counts. Note that search already excludes forked repos unless `fork:true` is set.
  - Name owner type one way, matching GitHub's `User` / `Organization`.

### N4. The stargazer restriction is in the wrong tense - Severity: Nit
* **Reviewer Lens:** `style`, `comprehension`
* **Affected Scope:** Line 63
* **Recommendation:** write "Since July 2026 the stargazer listing is limited to ...", and link the specific docs section.

### N5. The storage estimate has no arithmetic - Severity: Nit
* **Reviewer Lens:** `style`, `design`, `implementation-readiness`
* **Affected Scope:** Line 75
* **Recommendation:** with a ranks table, 2-3 million rows a year comes to roughly 150-300 MB with indexes. That is under 500 MB, but not "well under". Measure after one week of real runs.

### N6. The `runs` table duplicates Actions run history - Severity: Nit
* **Reviewer Lens:** `zoom-out`
* **Affected Scope:** Line 74
* **Recommendation:** if you go with JSON, drop the table and put `generated_at` and the call count in `latest.json`. Keep the table only if you keep Supabase, because B2's publish pointer needs it.

### N7. Extras are unspecified - Severity: Nit
* **Reviewer Lens:** `implementation-readiness`, `zoom-out`, `design`
* **Affected Scope:** Lines 97, 128-130
* **Recommendation:** move the digest and the API to "later, if traffic". CSV becomes a static file next to `latest.json`. If the digest happens, a weekly workflow creates a Buttondown **draft**; it does not send automatically.

### N8. Free CSV vs a paid export, and flags as content - Severity: Nit
* **Reviewer Lens:** `inventive-catalyst`
* **Affected Scope:** Lines 97, 130, 136
* **Recommendation:** keep today's list free and sell the history. A weekly "anomalies" section turns flagged repos into content, but only states measured facts and has an appeal path.

### N9. Rendering details - Severity: Nit
* **Reviewer Lens:** `design`, `implementation-readiness`, `style`
* **Affected Scope:** Lines 57, 94, 102
* **Recommendation:**
  - Blank fields render nothing, or a dash in numeric columns.
  - Avatars use a plain `<img>` with `?s=40` and `loading="lazy"`, not `next/image`, which would use up the Hobby image quota.
  - The empty chart state reads "Tracking since <date>".

### N10. Style tidy-ups - Severity: Nit
* **Reviewer Lens:** `style`, `structural`
* **Affected Scope:** Lines 3, 9, 11, 17, 59, 67, 76, 83, 96, 117, 122, 137, 155-157
* **Recommendation:**
  - Use one date format throughout.
  - "Live ... refreshed daily" becomes "refreshed once a day".
  - Replace "because AI projects move fast" with the 1-of-100 overlap evidence.
  - "Complete results" becomes "`incomplete_results` was false".
  - Give the cron expression.
  - Drop or quantify "plenty", "fast", "slightly" and "honest".
  - Fill the empty EGM section with a link to this report.

---

## Recommended Design Direction: "Instrument panel"

Dark first, with the precision of a developer tool (Linear, Vercel, Raycast data screens). The list stays a dense real `<table>`, numbers are monospaced, and colour appears only where it carries meaning. A solo developer can build it with Tailwind and shadcn.

**Keep from Hannam:** restraint, no stock imagery, right-aligned tabular numbers, small muted avatars, hairline row rules. The gold survives as the single amber accent.
**Drop:** the warm off-white page, gold rules, serif headings, and the airy spacing between rows.

**Type:** Geist Sans for the interface (H1 28/32, weight 600, -0.02em tracking; row title 15/20; description 13/18). Geist Mono with `tabular-nums` for every rank, count and delta. Load both through `next/font` (the `geist` package).

**Palette (check contrast with a tool):**

| Token | Dark | Light |
|---|---|---|
| bg | `#0A0A0B` | `#FAFAFA` |
| surface / hover | `#111113` / `#17171A` | `#FFFFFF` / `#F4F4F5` |
| hairline | `#26262B` | `#E4E4E7` |
| text | `#EDEDEF` | `#09090B` |
| text-2 | `#A1A1AA` | `#52525B` |
| text-3 | `#8A8A93` | `#6B6B74` |
| accent (amber) | `#F5B83D` | `#B45309` for text |
| gain / loss | `#3DD68C` / `#FF6B6B` | `#047857` / `#DC2626` |

Flags never use amber or red. They are neutral outlined chips with an icon and a word.

**Desktop layout (max width about 1120 px):**
1. A sticky 56 px bar: wordmark, the 12m/30d segmented switch, Cmd+K / `/` search (shadcn `Command`), and the theme control.
2. A one-line mono stat strip: "Updated 01:17 UTC · 4,566 repos >1k stars · ...".
3. Filter comboboxes (Popover + Command). Active filters show as removable chips.
4. The table: Rank | Δ | Repo | Stars | 7d | 30d trend | Stars/day | Age. Sorting is on the column headers, with `aria-sort`.

**Row (56 px, all 100 rows, no pagination):**
- **Rank:** mono and right-aligned. Ranks 1-3 are amber.
- **Δ chip:** movement since yesterday (▲3 / ▼2 / NEW / –).
- **Repo cell:** a 20 px avatar at 70% opacity, `owner/` in text-3, `repo` at weight 500. A one-line description goes underneath, with a language dot and up to 2 topic chips.
- **Stars:** "481.8k", with the exact figure in `title` and `aria-label`.
- **7d:** a green-tinted "+12.4k" pill, or a grey "new to list" pill.
- **Sparkline:** an 80x24 hand-written SVG polyline of 30 days of daily gains, about 15 lines of code and no chart library. It is `aria-hidden` because the 7d column carries the same information. Before 7 snapshots exist it shows "tracking since <date>" instead of a fake line.
- **Click target:** the whole row, through a `::after` overlay on the repo link.
- **Flags:** chips with tooltips that link to the method page.

**12m/30d switch:** two real links (`/` and `/30d`) so both pages stay static and shareable. The active one has `aria-current`. Filters in the URL carry over. The active pill slides in 180 ms.

**Mobile (under 640 px):** each row becomes three lines: (1) rank, owner/repo, stars; (2) description; (3) language dot, 7d chip, Δ chip, age. The sparkline is hidden. The switch spans the full width. Filters and sort open in a bottom-sheet `Drawer`. Touch targets are at least 44 px.

**Motion:** 120-200 ms ease-out transitions on hover, the switch pill and overlays only. Re-sorting is instant. No count-up numbers and no sparkline draw-in. An optional View Transitions crossfade between `/` and `/30d`. Everything is off under `prefers-reduced-motion`.

**Accessibility:**
- Text contrast at least 4.5:1. Chips and focus rings at least 3:1. The focus ring is 2 px amber with a 2 px offset.
- A skip link to the list. Tab order: switch, search, filters, sort headers, rows. `/` focuses search and Esc closes overlays.
- Deltas always carry a sign or arrow as well as colour.
- The theme follows the system setting (`next-themes`) with no flash on load.

**Alternative (not recommended):** "Swiss editorial". Light first on `#F5F5F0`, 48 px mono ranks in a fixed left column, Inter Display headings, and one red accent. It is more distinctive in screenshots, but fewer rows fit on screen.
