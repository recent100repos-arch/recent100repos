# SEO: technical fixes + keyword plan

Written 2026-12-03. Covers what was fixed in code (and verified live), and
what only the site owner can do next.

## What was broken, and what changed

- `/sitemap.xml` returned 404. Added `app/sitemap.ts`: lists `/`, `/30d`,
  `/method`, and every `/lang/<slug>` and `/30d/lang/<slug>` page, generated
  from the live language list so it never goes stale.
- `robots.txt` had no `Sitemap:` line (it was Cloudflare's managed
  content-signals file, since Vercel had no origin route for it). Added
  `app/robots.ts`, allowing all crawlers and pointing to the sitemap.
  Verified live: Vercel now serves this at `/robots.txt` (`x-matched-path:
  /robots.txt`) and Cloudflare no longer substitutes its own — the content-
  signals block only appeared because there was nothing at the origin to
  override. No Cloudflare setting was touched.
- `/30d`, `/method`, and both `/lang/[lang]` pages had a title but no unique
  meta description; home and the per-language pages had no canonical tag at
  all. Added a one-line description and `alternates.canonical` to each.
- `metadataBase` wasn't set on the root layout, so canonical tags rendered as
  relative paths (`href="/30d"`) instead of absolute `www` URLs. Added it.
- No structured data anywhere. Added an `ItemList` JSON-LD block (schema.org)
  to `Board`, so every list page (home, 30d, each language) describes its
  ranked repos to search engines.

## Live checks (2026-12-03, after deploy)

| Check | Result |
|---|---|
| `GET /sitemap.xml` | `200`, `content-type: application/xml`, lists home/30d/method/32 lang pages |
| `GET /robots.txt` | `200`, `Sitemap: https://www.recent100.live/sitemap.xml`, served by Vercel |
| `/` title + canonical | `Recent 100: the most-starred new repos` / `https://www.recent100.live` |
| `/30d` title + description + canonical | present, unique |
| `/method` title + description + canonical | present, unique |
| `/lang/python` title + description + canonical | `Recent 100: top new Python repos (12 months)` / `/lang/python` |
| `/30d/lang/rust` title + description + canonical | `Recent 100: top new Rust repos (30 days)` / `/30d/lang/rust` |
| JSON-LD `ItemList` | present on `/`, `/lang/python`, confirmed 100 items on home |

Commits: `feccedd` (sitemap, robots, descriptions, canonicals, JSON-LD) and
`0ad357e` (metadataBase for absolute canonicals), both on `main`, both
deployed and verified above. `npm test` (12 tests) and `npm run build`
passed before each push.

Untouched, found mid-task and left alone: there's unrelated in-progress
branding work sitting uncommitted in this checkout (a logo/glow visual
refresh touching `Board.tsx`, `Table.tsx`, `globals.css`, plus `LAUNCH.md`
and a `design-review/` folder) — that wasn't part of this job, so it's still
sitting in the working tree exactly as found, not committed or discarded.

## 15 keywords this site can realistically rank for

| # | Keyword | Page / content idea |
|---|---|---|
| 1 | new github repos | Home (`/`) — it already is this list; make sure the H1/intro says it plainly |
| 2 | most starred github repos this year | Home — the 12-month window is the direct match for "this year" |
| 3 | trending github repos 2026 | Home or a short "Trending Now" blurb above the fold; refresh the year in copy each January |
| 4 | top new python repos | `/lang/python` — title already matches; add 1–2 sentences of context above the table |
| 5 | new typescript projects github | `/lang/typescript` |
| 6 | new rust projects github | `/lang/rust` |
| 7 | newest github repos this month | `/30d` — "this month" maps to the 30-day window |
| 8 | most starred repos last 30 days | `/30d` |
| 9 | github stars per day | A short explainer post/section (reuse the "Stars/day" method text) targeting people searching how to measure repo growth speed |
| 10 | fastest growing github repos | A "fastest growing" view sorted by stars/day instead of total stars — easy content variant of the existing data, could be its own page |
| 11 | claude code skills github | A `/topic/claude-code` page — "claude-code" is already the single most common topic (38 of the top 100); topic pages are free long-tail pages from data already fetched |
| 12 | mcp servers github | Same idea, `/topic/mcp` — second-most common topic |
| 13 | ai agent repos github | `/topic/ai-agents` |
| 14 | github repo ranking methodology | `/method` — already covers this; make sure the page title/H1 says "ranking methodology" somewhere for the exact-match phrase |
| 15 | new open source projects to watch | A monthly roundup post ("Open source projects to watch — [Month]") linking into the 30-day and language pages; good for backlinks and repeat visits |

Topic pages (11–13) reuse data already in `data/latest.json` (`topics` field
per repo) — same pattern as the existing `/lang/[lang]` pages, just keyed on
topic instead of language. Flagging as the highest-leverage next build since
it's close to zero new data work.

## Steps only the site owner can do

These need a login or a Cloudflare/DNS/GitHub change, so they weren't done
here:

1. **Google Search Console**: verify `recent100.live` (DNS TXT record or HTML
   file), then submit `https://www.recent100.live/sitemap.xml` under
   Sitemaps.
2. **Bing Webmaster Tools**: verify the same way, submit the same sitemap
   URL. Bing also feeds Microsoft Copilot's citations, so this one is worth
   doing even if Google is the priority.
3. **IndexNow** (Bing + others): once verified in Bing Webmaster Tools, turn
   on IndexNow so new daily data pings search engines same-day instead of
   waiting for a crawl.
4. **Cloudflare content signals**: decide whether `search` / `ai-input` /
   `ai-train` should be allowed or restricted for this site (currently
   unset, meaning "neither granted nor restricted"). This is a judgment call
   about AI crawlers reusing the daily rankings, not a technical fix.
5. **Backlinks**: post the site on Hacker News / r/github / X when a
   milestone repo makes the list — the per-row "Post" and "Badge" buttons
   already exist for this, they just need outreach.
6. **GitHub README badges**: encourage repo owners who land in the top 100
   to add the Recent 100 badge (already built) to their README — each badge
   embed is a backlink.
