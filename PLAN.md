# Top 100 New GitHub Repos: Build Plan (v2, after EGM review)

28 Nov 2026 · Stefan Potgieter

Status: plan only. Nothing is built or deployed until you say yes. Reviewed by EGM on 28 Nov 2026; the full report is [EGM-REVIEW.md](EGM-REVIEW.md). Every blocker and major finding is folded in below; where reviewers disagreed, the choice is listed under "Your decisions" with a recommended default.

## The idea

A site that ranks the 100 most-starred GitHub repos created in the last 12 months, refreshed once a day. The window rolls: a repo drops off on its first birthday.

A second view ranks repos created in the last 30 days. The two lists barely overlap (1 repo of 100 on 28 Nov 2026), so they show different things. A switch at the top flips between them.

## Goals and non-goals

Goals:
- The rolling 12-month top 100. None of the sites checked (GitHub Trending, OSS Insight, Git Stars' Newcomer Ranking) shows this window; Git Stars already covers 30 days.
- Our own daily star history from day one, since GitHub's stargazer listing is now limited to repo admins. That history is what nobody can copy later.
- Flags shown openly, with the method public.

Non-goals for v1: user accounts, a public API, a paid export, the email digest, forked repos, backfilled history.

v1 is done when: the home list and the 30-day list are live, filtered by language, with stars per day and the three v1 flags, and the daily job has 7 good runs in a row.

## Data source: checked live

GitHub REST search, run on 28 Nov 2026 at about 15:20 UTC: `q=created:>2025-11-28, sort=stars, order=desc, per_page=100`. `incomplete_results` was false.

| # | Repo | Stars | Language | Created |
|---|------|------:|----------|---------|
| 1 | morluto/rea | 481,830 | TypeScript | 2026-04-14 |
| 2 | mattpocock/skills | 334,594 | Shell | 2026-02-03 |
| 3 | affaan-m/ECC | 312,224 | JavaScript | 2026-01-18 |
| 4 | deepseek-ai/deepseek-harness | 288,311 | TypeScript | 2026-08-13 |
| 5 | multica-ai/andrej-karpathy-skills | 236,544 | none | 2026-01-27 |
| 6 | DietrichGebert/ponytail | 200,560 | JavaScript | 2026-06-12 |
| 7 | ultraworkers/claw-code | 194,695 | Rust | 2026-03-31 |
| 8 | nextlevelbuilder/ui-ux-pro-max-skill | 155,432 | Python | 2025-11-30 |
| 9 | Graphify-Labs/graphify | 154,475 | Python | 2026-04-03 |
| 10 | stablyai/orca | 143,374 | TypeScript | 2026-03-17 |

Number 100 was freestylefly/awesome-gpt-image-2 at 36,238 stars. 4,566 repos created in the window have more than 1,000 stars.

### 30-day view

Same query with `created:>2026-10-29`, run at about 15:45 UTC. Number 100 had 1,509 stars; 165 repos in the window have more than 1,000 stars.

| # | Repo | Stars | Language | Created |
|---|------|------:|----------|---------|
| 1 | storytold/craft-anything | 45,074 | Rust | 2026-10-31 |
| 2 | deepseek-ai/dsh-superagent-prototype | 24,764 | TypeScript | 2026-10-31 |
| 3 | libracoder/kiri | 14,130 | Rust | 2026-11-02 |
| 4 | Marvisak/VIctory | 14,046 | Rust | 2026-11-23 |
| 5 | Minireel/HGhub | 12,304 | Rust | 2026-11-03 |
| 6 | janestreet/agent_skills | 12,137 | none | 2026-11-03 |
| 7 | erkamyaman/rust-anything | 11,048 | Rust | 2026-11-16 |
| 8 | zortos293/Lichii | 10,394 | C++ | 2026-10-31 |
| 9 | patch-gg/pixelfx | 9,727 | JavaScript | 2026-10-30 |
| 10 | Lee-xeo/Claude-Cage | 9,220 | Go | 2026-10-31 |

## What the live run showed

Within the 12-month top 100:
- Fields returned: name, owner (`User` or `Organization`), description, stars, forks count, open issues, language, topics, licence, created and pushed dates, archived flag, homepage. One call returns a batch of 100 with everything the site needs.
- Forked repos: search leaves them out unless `fork:true` is set. None in the top 100.
- Gaps: 1 archived, 4 with no language, 25 with no topics, 1 with no description.
- Languages: Python 34, TypeScript 22, JavaScript 11, Rust 11, Go 5 (83 of 100; the rest spread out). Top topics: claude-code (38), ai-agents (27), mcp, llm and codex (20 each).
- 1,000-result cap: batch 11 returns an error. The top 1,000 is the ceiling per query.
- Language filter works in the query (`language:Rust`), so each language gets its own true top 100.
- Rate limit: 30 search calls a minute with a token, 10 without.
- Anomalies: some leaders have very high fork counts (rea about 117,000, claw-code about 107,000). Flag them; never drop them quietly.
- Star history: since July 2026 the stargazer listing is limited to repo admins and collaborators (per GitHub's docs; not tested from here). The site keeps its own daily snapshots instead.

## How the data flows

### 1. Daily job

GitHub Actions, `cron: "17 1 * * *"` (an odd minute, since top-of-hour runs are often delayed) plus `workflow_dispatch` for manual runs.

- `today` is the UTC date at job start. Window starts: today minus 1 calendar year, and today minus 30 days. Queries use `created:>{start}`, so the start day itself is excluded; the method page says so.
- Calls, 50 in total, one every 2.5 seconds (about 2 minutes):
  - 12-month top 1,000: 10 batches of 100;
  - 30-day top 1,000: 10 batches;
  - top 100 per language for 12 months: 15 calls;
  - top 100 per language for 30 days: 15 calls.
- Languages: the 15 most common in the 12-month top 1,000, recomputed on the 1st of each month. Repos with no language appear only in the overall lists.
- Retries: 403, 422, 429 and 5xx up to 4 times, honouring `Retry-After` and `x-ratelimit-reset`, otherwise waiting 1, 2, 4, then 5 minutes (secondary rate limits give no wait time); after that the run fails.
- Token: a fine-grained PAT with no scopes, stored as the Actions secret `GH_SEARCH_TOKEN`.
- Ranks are computed by the job: merge all batches of a list, remove duplicates by repo id, sort by stars descending then id ascending, number 1..N.

### 2. A good run, and what gets published

A run is published only if every check passes:
- every call returned 200 (after retries);
- `incomplete_results` was false on every batch;
- each list has the expected rows (1,000, or 100 per language, or fewer only if the window holds fewer);
- the 12-month top 100 overlaps yesterday's by at least 80%;
- no more than 5% of tracked repos fell more than 20% in stars since yesterday (single drops are real: GitHub purges fake stars from spam rings).

If a check fails, nothing is published, the reason is recorded, and the site keeps yesterday's data with a "data held: reason" note. A manual override re-runs with `workflow_dispatch`.

### 3. Storage (recommended: JSON in the repo)

The job commits files to the site's repo; the push makes Vercel rebuild. A failed run commits nothing, so "last good data" is automatic, and every commit counts as repo activity, which stops GitHub from switching the schedule off after 60 idle days.

- `data/latest.json`: generated_at, run id, call count, both windows' lists with ranks.
- `data/snapshots/YYYY-MM-DD.json`: per repo id: stars, forks, open issues, and ranks per list.
- `data/repos.json`: repo details keyed by GitHub's numeric id (so a rename keeps its history).
- `data/hidden.json`: repo id, reason, date hidden.
- `public/latest.csv`: today's list.

About 100-150 KB a day, 50-70 MB a year before git compression.

Every row is keyed by GitHub's repo id. Ranks are stored per list key: `12m`, `30d`, `12m:lang:rust`, `30d:lang:rust`. Re-running a day overwrites that day's file.

The Supabase alternative is in "Alternatives considered" and decision 1.

### 4. Watchdog

A second scheduled workflow checks `latest.json`. If there has been no good run for 36 hours it opens a GitHub issue (which emails you). After 48 hours the site shows "Data is N days old".

## Metrics and flags (shown on the method page)

- `age_days = max(1, whole UTC days since created_at)`.
- Stars per day = stars / max(age_days, 3). Labelled "lifetime average". The minimum of 3 stops a 1-day-old repo from topping the sort.
- 7-day gain = stars today minus stars on the snapshot exactly 7 days ago. If the repo was created inside those 7 days, the gain is its current stars. If it existed but was not tracked 7 days ago, show "new to list", not a number. No interpolation. The 30-day gain works the same way.
- Rank change = yesterday's rank minus today's in the same list; "NEW" if it was not on yesterday's list.
- Unusual fork ratio: forks / stars above the 99th percentile of today's 12-month top 1,000 and above 0.5.
- Star spike: one day's gain above max(5 × the median daily gain of the previous 14 days, 2,000). Only once 14 snapshots exist.
- Leaving soon: created on or before today minus 351 days.
- Flag wording stays neutral ("unusual fork ratio"), never "suspicious" or "farmed". Flagged repos stay in place in the ranking with the chip.

## Stack

- Site: Next.js (App Router) on Vercel, team dwergie007-maxs-projects. Pre-render `/`, `/30d`, the language pages and the method page. Repo pages render on first request and are cached.
- Filtering, sorting and search run in the browser over one JSON file per window. Filter state lives in the URL, so every view is shareable. No database key reaches visitors.
- Job: a TypeScript script run by GitHub Actions in the same public repo (free).
- UI: Tailwind and shadcn/ui, the Geist fonts through `next/font`.

## Alternatives considered

| Choice | Picked | Rejected | Why |
|---|---|---|---|
| Storage | JSON committed to the repo | Supabase Postgres | Pages are static, so a database is only read at build time. JSON removes a service, keys, row-level security, the pause risk and the rebuild hook, and keeps the schedule alive. Supabase returns only if a live API is built. |
| Job runner | GitHub Actions | Vercel Cron | The run is slow on purpose (rate limits); Actions handles that and commits the data. |
| Star history | Own daily snapshots | Stargazer endpoints | Restricted since July 2026. |
| Per-language lists | Own query per language | Slicing the overall list | Slicing would miss repos outside the overall top 1,000. |
| Refresh | Push-to-deploy rebuild | ISR revalidation | Nothing to revalidate without a database. |
| Data source | REST search | GH Archive backfill, GraphQL refresh | Kept for later (see "Later"), after checking the sources still exist. |

## Pages: v1 and later

v1:
- Home (`/`) and 30-day (`/30d`): the ranked list, language filter, search, sort by stars or stars per day.
- Language pages (`/lang/rust`, `/30d/lang/rust`); the language filter links to them.
- Method page: the exact queries, the run time, every formula and flag threshold above, the hide list with reasons.
- Flags: archived, no description, unusual fork ratio.
- CSV of today's list.

At day 7: the 7-day gain column, rank-change chips, the 30-day sparkline, repo pages with star charts.
At day 14: the star-spike flag.
At day 30: 30-day risers (from the 12-month top 1,000).
Later, if traffic justifies it: topic pages (only topics with at least 10 repos in the 12-month top 1,000), owner-type filter, RSS, the weekly digest (a workflow that makes a Buttondown draft, never sends by itself), a paid history export.

Before day 7, chart slots read "Tracking since <date>", never a fake line.

## Design: "Instrument panel"

Dark first, with the precision of developer-tool data screens (Linear, Vercel, Raycast). The list is a dense real table, all 100 rows, no pagination. Colour appears only where it means something.

Kept from the old direction: restraint, no stock imagery, right-aligned tabular numbers, small muted avatars, hairline row rules, and the gold as a single amber accent. Dropped: the warm off-white page, serif headings and airy rows.

**Type.** Geist Sans for the interface (H1 28/32 weight 600, -0.02em; row title 15/20; description 13/18). Geist Mono with `tabular-nums` for every rank, count and change.

**Colour.**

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

Flags never use amber or red: neutral outlined chips with an icon and a word.

**Desktop layout (max width about 1120 px).**
1. A sticky 56 px bar: wordmark, the 12 months / 30 days switch, search on Cmd+K or `/`, theme.
2. A one-line mono stat strip: "Updated 01:17 UTC · 4,566 repos over 1k stars · …".
3. Filter menus; active filters show as removable chips.
4. The table: Rank | Δ | Repo | Stars | 7d | 30d trend | Stars/day | Age. Sorting on the column headers.

**Row (56 px).**
- Rank in mono, right-aligned; ranks 1-3 in amber.
- Δ chip: ▲3 / ▼2 / NEW / –.
- Repo: 20 px avatar at 70% opacity, `owner/` muted, `repo` at weight 500, a one-line description below with a language dot and up to 2 topic chips.
- Stars as "481.8k", the exact figure in the tooltip and `aria-label`.
- 7d: a green-tinted "+12.4k" pill, or a grey "new to list" pill.
- Sparkline: an 80 × 24 hand-drawn SVG line of 30 days of daily gains, no chart library.
- The whole row is the click target. Flag chips link to the method page.
- Blank fields show nothing, or a dash in number columns.

**The switch.** Two real links (`/` and `/30d`), so both pages stay static and shareable; filters in the URL carry over. The active pill slides in 180 ms.

**Mobile (under 640 px).** Each row becomes three lines: rank, owner/repo, stars; the description; language, 7d, Δ and age. No sparkline. Filters and sort open in a bottom sheet. Touch targets at least 44 px.

**Motion.** 120-200 ms ease-out on hover, the switch and overlays only. Re-sorting is instant. No count-up numbers. Everything off under reduced-motion settings.

**Accessibility.** Text contrast at least 4.5:1, chips and focus rings at least 3:1, a 2 px amber focus ring. A skip link to the list. Changes always carry a sign or arrow as well as colour. The theme follows the system setting with no flash on load.

Avatars use a plain `<img>` with `?s=40` and `loading="lazy"`, so they do not use up Vercel's image quota.

## Files

- `.github/workflows/daily.yml`, `.github/workflows/watchdog.yml`
- `scripts/fetch.ts` (calls, retries, ranking, checks, writing files)
- `lib/metrics.ts` (age, stars per day, gains, flags) with `lib/metrics.test.ts`
- `data/…` and `public/latest.csv` (written by the job)
- `app/page.tsx`, `app/30d/page.tsx`, `app/lang/[lang]/…`, `app/30d/lang/[lang]/…`, `app/method/page.tsx`, later `app/r/[owner]/[repo]/page.tsx`

## Build order and pass criteria

1. **Daily job and data files. Start this first, even before the site**: every day it is not running is history lost. Pass: 7 good runs in a row, no repo duplicated within a list, a re-run of the same day changes nothing, the watchdog fires when the job is disabled.
2. **v1 pages with the design.** Pass: Lighthouse accessibility 100, all 100 rows readable at 375 px wide, filters survive a page reload, the method page matches `lib/metrics.ts`.
3. **Day-7 features**, then the spike flag at day 14 and risers at day 30.
4. **Later items**, only if traffic justifies them.

Unit tests cover: age on day 0, a missing 7-day-old snapshot, the window boundary, duplicate removal across batches, each flag threshold.

## Hosting cost

Prices read on 28 Nov 2026:

| Item | Start | If it grows |
|------|-------|-------------|
| Vercel | Hobby, $0 | Pro, $20/month (needed before any sponsor; see Risks) |
| GitHub Actions | $0 for a public repo | $0 |
| Supabase | not needed with JSON storage | Pro from $25/month, only for a live API |
| Domain | not priced yet | same |

## Making money from it

Modest, and only once there is traffic:
1. One sponsored slot, clearly labelled and outside the ranking.
2. The weekly digest, with sponsorship once it has readers.
3. Today's list stays free; the history is what could be sold, after checking GitHub's API terms.
4. A calling card for your studio work.

## Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Schedule silently stops (60 idle days, dropped cron runs) | High without fixes | Daily commits, odd-minute cron, watchdog issue at 36 h, stale banner at 48 h |
| A bad or half run gets published | Medium | The good-run checks; nothing is committed unless all pass |
| Vercel Hobby is for non-commercial use (not verified) | Certain once sponsored | Move to Pro before the first sponsor or paid item |
| Star farming at the top of the list | Medium | Open, neutral flags; manual hide list with reasons for clear abuse only |
| Token leak | Low | No-scope PAT in Actions secrets only; the site holds no keys |
| GitHub tightens search or the rate limit | Low | Stored history keeps the site up while the job is fixed |
| Search counts trail live stars | Certain, small | The update time is on every page |
| GitHub branding | Low | Credit GitHub as the source; keep its name and logo out of the site name and domain |

Unverified claims to check against current docs before build: the 60-day schedule shut-off, Vercel Hobby's commercial terms, and GH Archive availability.

## Later (optional ideas from the review)

- Track every repo ever seen in the window and refresh its stars through GraphQL in batches of 100, so a repo that slips out of the top 1,000 for a day keeps its history.
- A one-off GH Archive backfill so gains and charts work on launch day, disclosed on the method page.
- Slicing the window by month to get past the 1,000-result cap for risers.

## Your decisions before build

| # | Decision | Recommended default | Blocks |
|---|---|---|---|
| 1 | Storage: JSON in the repo, or Supabase | JSON in the repo | Step 1 |
| 2 | Which GitHub account holds the repo | your personal account | Step 1 |
| 3 | Name and domain (no "GitHub" in it) | Decided 28 Nov 2026: "Recent 100" at www.recent100.live (GoDaddy, apex redirects to www) | Step 2 launch |
| 4 | Start on Vercel Hobby or Pro | Hobby, move to Pro before any sponsor | Step 2 launch |
| 5 | Archived repos: keep with a flag, or drop | keep with a flag | Step 2 |
| 6 | Weekly digest on Buttondown | later, if traffic | Step 4 |

## Sources

- Live GitHub search runs, 28 Nov 2026 (results above).
- EGM review: [EGM-REVIEW.md](EGM-REVIEW.md)
- GitHub search API: https://docs.github.com/en/rest/search/search
- GitHub starring API: https://docs.github.com/en/rest/activity/starring
- Vercel pricing: https://vercel.com/pricing and cron limits: https://vercel.com/docs/cron-jobs/usage-and-pricing
- Supabase pricing: https://supabase.com/pricing and pausing: https://supabase.com/kb/faqs/platform/free-project-pausing
- Compared sites: GitHub Trending (https://github.com/trending), OSS Insight (https://ossinsight.io), Git Stars.
