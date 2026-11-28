# Recent 100

The 100 most-starred GitHub repositories created in the last 12 months, and in the last 30 days, refreshed once a day.

- `scripts/fetch.ts` runs daily in GitHub Actions (`.github/workflows/daily.yml`), searches GitHub, checks the run, and commits `data/` only when every check passes. Each push rebuilds the site on Vercel.
- `lib/metrics.ts` holds every public formula; the `/method` page explains them.
- `data/snapshots/` is the daily star history, kept from the first run.

Run locally: `npm install`, `npm test`, `GH_TOKEN=... npm run fetch`, `npm run dev`.

Data from the GitHub REST API. Not affiliated with GitHub.
