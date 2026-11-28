// Daily job: search GitHub, rank, check, and write data files only if the run is good.
// Usage: GH_TOKEN=... node scripts/fetch.ts
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { utcDate, windowStart, addDays } from "../lib/metrics.ts";
import { toRepo, rankList, topLanguages, checkRun, slug, toCsv, type Repo, type Batch, type Prev } from "../lib/job.ts";

const token = process.env.GH_TOKEN;
if (!token) throw new Error("GH_TOKEN is not set");

const PACE_MS = 4000; // 15 calls a minute: well under the 30/min search limit, and gentler on secondary limits
const today = utcDate(new Date());
const runId = process.env.GITHUB_RUN_ID ?? `local-${Date.now()}`;
const readJson = (p: string) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let calls = 0;
let last = 0;
async function search(q: string, page: number): Promise<Batch> {
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=100&page=${page}`;
  for (let attempt = 0; ; attempt++) {
    await sleep(Math.max(0, last + PACE_MS - Date.now()));
    last = Date.now();
    calls++;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (res.ok) return res.json();
    const retryable = [403, 422, 429].includes(res.status) || res.status >= 500;
    if (!retryable || attempt >= 4) throw new Error(`${res.status} on ${q} page ${page}: ${await res.text()}`);
    const retryAfter = Number(res.headers.get("retry-after"));
    const reset = Number(res.headers.get("x-ratelimit-reset"));
    const wait = retryAfter ? retryAfter * 1000 : reset && res.headers.get("x-ratelimit-remaining") === "0" ? reset * 1000 - Date.now() + 1000 : 60_000 * 2 ** attempt; // secondary limits give no time; GitHub asks for at least a minute
    console.warn(`retry ${attempt + 1} after ${res.status}, waiting ${Math.round(wait / 1000)}s`);
    await sleep(Math.min(wait, 300_000));
  }
}

const repos: Record<string, Repo> = {};
const lists: Record<string, number[]> = {};
const expected: Record<string, number> = {};
const incomplete: string[] = [];
const hidden = new Set<number>((readJson("data/hidden.json") ?? []).map((h: { id: number }) => h.id));

async function fetchList(key: string, q: string, cap: number) {
  const got: Repo[] = [];
  let total = 0;
  for (let page = 1; page <= cap / 100; page++) {
    const b = await search(q, page);
    total = b.total_count;
    if (b.incomplete_results) incomplete.push(`${key} batch ${page}`);
    const batch = b.items.map(toRepo);
    got.push(...batch);
    if (batch.length < 100) break;
  }
  for (const r of got) repos[r.id] = r;
  lists[key] = rankList(got, hidden).slice(0, cap);
  expected[key] = Math.min(total, cap) - got.filter((r) => hidden.has(r.id)).length;
  console.log(`${key}: ${lists[key].length} of ${total}`);
}

const start = { "12m": windowStart(today, "12m"), "30d": windowStart(today, "30d") };
await fetchList("12m", `created:>${start["12m"]}`, 1000);
await fetchList("30d", `created:>${start["30d"]}`, 1000);

// The 15 most common languages in the 12m top 1,000, recomputed on the 1st of the month.
let langs = readJson("data/languages.json");
if (!langs || today.endsWith("-01")) {
  langs = { computed: today, languages: topLanguages(lists["12m"].map((id) => repos[id]), 15) };
}
for (const lang of langs.languages as string[]) {
  for (const w of ["12m", "30d"] as const) {
    await fetchList(`${w}:lang:${slug(lang)}`, `created:>${start[w]} language:"${lang}"`, 100);
  }
}

const prev: Prev | null = readJson("data/latest.json");
const problems = checkRun(lists, expected, incomplete, repos, prev);
if (problems.length && process.env.FORCE !== "1") {
  console.error("Run held, nothing written:\n- " + problems.join("\n- "));
  process.exit(1);
}

// Keep only repos that are on some list.
const keep = new Set(Object.values(lists).flat());
const kept = Object.fromEntries(Object.entries(repos).filter(([id]) => keep.has(Number(id))));

// X handles from GitHub profiles, for owners in the two top 100s, so posts can tag them.
// New owners are looked up, known ones every 30 days; a failed lookup is retried tomorrow and never holds the run.
const owners: Record<string, { x: string | null; checked: string }> = readJson("data/owners.json") ?? {};
const due = [...new Set([...lists["12m"].slice(0, 100), ...lists["30d"].slice(0, 100)].map((id) => repos[id].owner))]
  .filter((o) => !owners[o] || owners[o].checked <= addDays(today, -30))
  .slice(0, 300);
for (const login of due) {
  await sleep(250);
  try {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(login)}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" },
    });
    if (!res.ok) throw new Error(String(res.status));
    const u = await res.json();
    owners[login] = { x: u.twitter_username || null, checked: today };
  } catch (e) {
    console.warn(`owner ${login}: ${(e as Error).message}`);
  }
}
console.log(`owners: ${due.length} looked up, ${Object.values(owners).filter((o) => o.x).length} with an X handle`);

mkdirSync("data/snapshots", { recursive: true });
mkdirSync("public", { recursive: true });
const generated_at = new Date().toISOString();
writeFileSync("data/owners.json", JSON.stringify(owners, null, 1) + "\n");
writeFileSync("data/languages.json", JSON.stringify(langs, null, 1) + "\n");
writeFileSync(
  "data/latest.json",
  JSON.stringify({ date: today, generated_at, run_id: runId, calls, windows: start, languages: langs.languages, lists, repos: kept }) + "\n",
);
writeFileSync(
  `data/snapshots/${today}.json`,
  JSON.stringify({
    date: today,
    run_id: runId,
    stars: Object.fromEntries(Object.values(kept).map((r) => [r.id, [r.stars, r.forks, r.open_issues]])),
    lists,
  }) + "\n",
);
writeFileSync("public/latest.csv", toCsv(lists["12m"].slice(0, 100), kept));
writeFileSync("public/latest-30d.csv", toCsv(lists["30d"].slice(0, 100), kept));
if (!existsSync("data/hidden.json")) writeFileSync("data/hidden.json", "[]\n");
console.log(`Good run ${runId}: ${calls} calls, ${Object.keys(kept).length} repos${problems.length ? " (forced)" : ""}`);
