// Build-time data loading: turns data/latest.json + snapshots into table rows.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import type { Repo } from "./job.ts";
import { slug } from "./job.ts";
import * as m from "./metrics.ts";

type Latest = {
  date: string;
  generated_at: string;
  run_id: string;
  calls: number;
  windows: { "12m": string; "30d": string };
  languages: string[];
  lists: Record<string, number[]>;
  repos: Record<string, Repo>;
};
type Snapshot = { date: string; stars: Record<string, [number, number, number]>; lists: Record<string, number[]> };

export type Row = {
  id: number;
  rank: number;
  full_name: string;
  owner: string;
  name: string;
  url: string;
  avatar: string;
  description: string | null;
  language: string | null;
  topics: string[];
  stars: number;
  spd: number;
  age: number;
  created: string;
  // "tracking" = no snapshot that far back yet; null = existed but untracked ("new to list")
  g7: number | null | "tracking";
  delta: number | null | "tracking";
  spark: number[] | null;
  flags: string[];
  leaving: boolean;
};

const dir = path.join(process.cwd(), "data");
const readJson = <T,>(p: string): T => JSON.parse(readFileSync(p, "utf8"));

let cache: { latest: Latest; snaps: Map<string, Snapshot>; first: string } | null = null;
function load() {
  if (cache) return cache;
  const latest = readJson<Latest>(path.join(dir, "latest.json"));
  const files = existsSync(path.join(dir, "snapshots")) ? readdirSync(path.join(dir, "snapshots")).sort() : [];
  const snaps = new Map<string, Snapshot>();
  // Only the last 31 days matter for gains and sparklines.
  for (const f of files.slice(-32)) snaps.set(f.slice(0, 10), readJson<Snapshot>(path.join(dir, "snapshots", f)));
  cache = { latest, snaps, first: files[0]?.slice(0, 10) ?? latest.date };
  return cache;
}

export function meta() {
  const { latest, first } = load();
  return {
    date: latest.date,
    generated_at: latest.generated_at,
    run_id: latest.run_id,
    calls: latest.calls,
    windows: latest.windows,
    trackingSince: first,
    languages: latest.languages.map((name) => ({ name, slug: slug(name) })),
    counts: { "12m": latest.lists["12m"]?.length ?? 0, "30d": latest.lists["30d"]?.length ?? 0 },
  };
}

export function hiddenList(): { id: number; full_name: string; reason: string; hidden_at: string }[] {
  const p = path.join(dir, "hidden.json");
  return existsSync(p) ? readJson(p) : [];
}

export function rows(key: string, limit = 100): Row[] {
  const { latest, snaps } = load();
  const today = latest.date;
  const ids = (latest.lists[key] ?? []).slice(0, limit);
  const yesterday = snaps.get(m.addDays(today, -1));
  const week = snaps.get(m.addDays(today, -7));
  const prevRank = new Map((yesterday?.lists[key] ?? []).map((id, i) => [id, i + 1]));

  const ratios = (latest.lists["12m"] ?? []).map((id) => {
    const r = latest.repos[id];
    return r.stars ? r.forks / r.stars : 0;
  });
  const forkBar = m.forkRatioThreshold(ratios);

  // Daily stars for the last 31 days, oldest first.
  const days = Array.from({ length: 31 }, (_, i) => m.addDays(today, i - 30));
  const haveDays = days.filter((d) => snaps.has(d)).length;

  return ids.map((id, i) => {
    const r = latest.repos[id];
    const age = m.ageDays(r.created_at, today);
    const series = days.map((d) => snaps.get(d)?.stars[id]?.[0]);
    const known = series.slice(1).map((s, j) => (s !== undefined && series[j] !== undefined ? s - series[j]! : undefined));
    const gains = known.map((g) => g ?? 0);
    const spikeToday = known[known.length - 1] ?? 0;
    const previous14 = known.slice(-15, -1).filter((g): g is number => g !== undefined);

    const flags: string[] = [];
    if (r.archived) flags.push("archived");
    if (!r.description) flags.push("no description");
    if (m.unusualForkRatio(r.forks, r.stars, forkBar)) flags.push("unusual fork ratio");
    if (m.starSpike(spikeToday, previous14)) flags.push("star spike");

    return {
      id,
      rank: i + 1,
      full_name: r.full_name,
      owner: r.owner,
      name: r.full_name.slice(r.owner.length + 1),
      url: `https://github.com/${r.full_name}`,
      avatar: `${r.avatar}${r.avatar.includes("?") ? "&" : "?"}s=40`,
      description: r.description,
      language: r.language,
      topics: r.topics.slice(0, 2),
      stars: r.stars,
      spd: m.starsPerDay(r.stars, age),
      age,
      created: r.created_at.slice(0, 10),
      g7: week ? m.gain(r.stars, r.created_at, today, 7, week.stars[id]?.[0]) : "tracking",
      delta: yesterday ? m.rankChange(i + 1, prevRank.get(id)) : "tracking",
      spark: haveDays >= 8 ? gains : null,
      flags,
      leaving: m.leavingSoon(r.created_at, today),
    };
  });
}

// For the README badge: repo name (lower case) to id, plus the repos that hold a top-100 place.
export function badgeLookup() {
  const { latest } = load();
  const ids = new Map(Object.values(latest.repos).map((r) => [r.full_name.toLowerCase(), r.id]));
  const top = new Set([...(latest.lists["12m"] ?? []).slice(0, 100), ...(latest.lists["30d"] ?? []).slice(0, 100)]);
  return { ids, lists: latest.lists, ranked: [...top].map((id) => latest.repos[id].full_name) };
}
