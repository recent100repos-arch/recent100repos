// Pure parts of the daily job, kept apart so they can be tested.

export type Repo = {
  id: number;
  full_name: string;
  owner: string;
  owner_type: string;
  avatar: string;
  description: string | null;
  language: string | null;
  topics: string[];
  license: string | null;
  homepage: string | null;
  created_at: string;
  pushed_at: string;
  archived: boolean;
  stars: number;
  forks: number;
  open_issues: number;
};

export type Batch = { total_count: number; incomplete_results: boolean; items: any[] };

export function toRepo(i: any): Repo {
  return {
    id: i.id,
    full_name: i.full_name,
    owner: i.owner.login,
    owner_type: i.owner.type,
    avatar: i.owner.avatar_url,
    description: i.description || null,
    language: i.language || null,
    topics: i.topics ?? [],
    license: i.license?.spdx_id ?? null,
    homepage: i.homepage || null,
    created_at: i.created_at,
    pushed_at: i.pushed_at,
    archived: !!i.archived,
    stars: i.stargazers_count,
    forks: i.forks_count,
    open_issues: i.open_issues_count,
  };
}

// Merge batches, drop duplicates and hidden repos, sort by stars desc then id asc.
export function rankList(repos: Repo[], hidden: Set<number>): number[] {
  const byId = new Map<number, Repo>();
  for (const r of repos) if (!hidden.has(r.id)) byId.set(r.id, r);
  return [...byId.values()].sort((a, b) => b.stars - a.stars || a.id - b.id).map((r) => r.id);
}

export const slug = (lang: string) =>
  lang.toLowerCase().replace(/\+/g, "p").replace(/#/g, "sharp").replace(/[^a-z0-9]+/g, "-");

export function topLanguages(repos: Repo[], n: number): string[] {
  const count = new Map<string, number>();
  for (const r of repos) if (r.language) count.set(r.language, (count.get(r.language) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map((e) => e[0]);
}

export type Prev = { lists: Record<string, number[]>; repos: Record<string, { stars: number }> };

// Returns the reasons a run must not be published; empty = good run.
export function checkRun(
  lists: Record<string, number[]>,
  expected: Record<string, number>,
  incomplete: string[],
  repos: Record<string, Repo>,
  prev: Prev | null,
): string[] {
  const problems: string[] = [];
  if (incomplete.length) problems.push(`incomplete_results on: ${incomplete.join(", ")}`);
  for (const [key, want] of Object.entries(expected)) {
    const got = lists[key]?.length ?? 0;
    // 2% slack: star order can shift between batches, leaving a few duplicates.
    if (got < Math.floor(want * 0.98)) problems.push(`${key}: ${got} rows, expected ${want}`);
  }
  if (prev?.lists["12m"]) {
    const before = new Set(prev.lists["12m"].slice(0, 100));
    const overlap = lists["12m"].slice(0, 100).filter((id) => before.has(id)).length;
    if (overlap < 80) problems.push(`12m top 100 overlaps yesterday by ${overlap}, need 80`);
    // A few repos losing stars is real (GitHub purging fake stars from spam rings); many at once means bad data.
    const fell = Object.entries(repos).filter(([id, r]) => {
      const was = prev.repos[id]?.stars;
      return was && r.stars < was * 0.8;
    });
    const tracked = Object.keys(repos).filter((id) => prev.repos[id]).length;
    if (fell.length > tracked * 0.05) problems.push(`${fell.length} of ${tracked} repos fell more than 20% in stars`);
  }
  return problems;
}

export function toCsv(ids: number[], repos: Record<string, Repo>): string {
  const esc = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = "rank,repo,stars,forks,language,created_at,description";
  const rows = ids.map((id, i) => {
    const r = repos[id];
    return [i + 1, r.full_name, r.stars, r.forks, r.language, r.created_at.slice(0, 10), r.description].map(esc).join(",");
  });
  return [head, ...rows].join("\n") + "\n";
}
