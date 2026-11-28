"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Row } from "@/lib/data.ts";

type Sort = "stars" | "spd" | "g7" | "new";
const SORTS: { key: Sort; label: string }[] = [
  { key: "stars", label: "Stars" },
  { key: "spd", label: "Stars/day" },
  { key: "g7", label: "7 days" },
  { key: "new", label: "Newest" },
];

const compact = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}m` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}k` : n.toLocaleString("en-US");
const ageLabel = (d: number) => (d < 60 ? `${d}d` : `${Math.round(d / 30.4)}mo`);
const g7Value = (r: Row) => (typeof r.g7 === "number" ? r.g7 : -1);

function Delta({ d }: { d: Row["delta"] }) {
  if (d === "tracking") return <span className="text-text-3">–</span>;
  if (d === null) return <span className="rounded border border-hairline px-1 text-[10px] font-medium text-accent">NEW</span>;
  if (d === 0) return <span className="text-text-3">–</span>;
  return d > 0 ? <span className="text-gain">▲{d}</span> : <span className="text-loss">▼{-d}</span>;
}

function Gain({ g }: { g: Row["g7"] }) {
  if (g === "tracking") return <span className="text-text-3">–</span>;
  if (g === null) return <span className="whitespace-nowrap rounded-full border border-hairline px-2 py-0.5 text-[11px] text-text-3">new to list</span>;
  return (
    <span className={`rounded-full px-2 py-0.5 ${g > 0 ? "bg-gain/12 text-gain" : g < 0 ? "bg-loss/12 text-loss" : "text-text-3"}`}>
      {g > 0 ? "+" : g < 0 ? "−" : ""}
      {compact(Math.abs(g))}
    </span>
  );
}

function Spark({ data, since }: { data: number[] | null; since: string }) {
  if (!data) return <span className="whitespace-nowrap text-[11px] text-text-3">from {since.slice(5)}</span>;
  const max = Math.max(1, ...data);
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * 80).toFixed(1)},${(22 - (Math.max(0, v) / max) * 20).toFixed(1)}`).join(" ");
  return (
    <svg width="80" height="24" viewBox="0 0 80 24" aria-hidden="true" className="inline-block">
      <polyline points={pts} fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

const SITE = "https://www.recent100.live";

// "Share your rank" kit: a prefilled X post and the README badge, for owners.
function Share({ r, list, path }: { r: Row; list: string; path: string }) {
  const [copied, setCopied] = useState(false);
  const text = `We're #${r.rank} on Recent 100, ${list}: ${r.full_name}`;
  const post = `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(SITE + path)}`;
  const badge = `[![Recent 100](${SITE}/badge/${r.full_name}.svg)](${SITE})`;
  const btn = "relative z-[1] rounded border border-hairline px-1.5 hover:border-accent hover:text-text focus-visible:opacity-100";
  return (
    <span className="flex gap-1.5 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
      <a href={post} target="_blank" rel="noopener" className={btn} aria-label={`Post ${r.full_name}'s rank on X`}>Post #{r.rank}</a>
      <button
        type="button"
        className={btn}
        aria-label={`Copy README badge for ${r.full_name}`}
        onClick={() => navigator.clipboard?.writeText(badge).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
      >
        {copied ? "Copied" : "Badge"}
      </button>
    </span>
  );
}

export default function Table({ rows, trackingSince, list, path }: { rows: Row[]; trackingSince: string; list: string; path: string }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("stars");
  const input = useRef<HTMLInputElement>(null);

  // Filter state lives in the URL so views are shareable.
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    setQ(p.get("q") ?? "");
    const s = p.get("sort") as Sort;
    if (SORTS.some((x) => x.key === s)) setSort(s);
  }, []);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    q ? p.set("q", q) : p.delete("q");
    sort !== "stars" ? p.set("sort", sort) : p.delete("sort");
    const qs = p.toString();
    history.replaceState(null, "", location.pathname + (qs ? `?${qs}` : ""));
  }, [q, sort]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest("input, textarea");
      if ((e.key === "/" && !typing) || (e.key === "k" && (e.metaKey || e.ctrlKey))) {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === "Escape" && typing) {
        setQ("");
        input.current?.blur();
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = needle
      ? rows.filter((r) => `${r.full_name} ${r.description ?? ""} ${r.topics.join(" ")}`.toLowerCase().includes(needle))
      : [...rows];
    const by: Record<Sort, (a: Row, b: Row) => number> = {
      stars: (a, b) => a.rank - b.rank,
      spd: (a, b) => b.spd - a.spd,
      g7: (a, b) => g7Value(b) - g7Value(a),
      new: (a, b) => a.age - b.age || a.rank - b.rank,
    };
    return list.sort(by[sort]);
  }, [rows, q, sort]);

  const th = "whitespace-nowrap px-2 py-2 font-normal text-[12px] text-text-3";
  const sortHeader = (key: Sort, label: string, cls = "") => (
    <th scope="col" aria-sort={sort === key ? (key === "new" ? "ascending" : "descending") : "none"} className={`${th} ${cls}`}>
      <button onClick={() => setSort(key)} className={`hover:text-text ${sort === key ? "text-text" : ""}`}>
        {label}
        {sort === key ? " ↓" : ""}
      </button>
    </th>
  );

  return (
    <section id="list" aria-label="Ranked repositories">
      <div className="sticky top-14 z-10 -mx-4 flex flex-wrap items-center gap-2 bg-bg/85 px-4 py-2 backdrop-blur-md">
        <label className="relative flex-1 min-w-[200px] max-w-sm">
          <span className="sr-only">Search repos</span>
          <input
            ref={input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, description, topic"
            className="h-9 w-full rounded-lg border border-hairline bg-surface pl-3 pr-12 text-[13px] placeholder:text-text-3 outline-none focus:border-accent"
          />
          <kbd className="num pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded border border-hairline px-1.5 text-[11px] text-text-3">/</kbd>
        </label>
        <div className="flex gap-1 sm:hidden" role="group" aria-label="Sort">
          {SORTS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSort(s.key)}
              aria-pressed={sort === s.key}
              className={`h-9 rounded-lg border px-2.5 text-[12px] ${sort === s.key ? "border-accent text-text" : "border-hairline text-text-2"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
        <span className="num ml-auto text-[12px] text-text-3">{shown.length} shown</span>
      </div>

      <table className="w-full border-collapse text-left">
        <thead className="border-b border-hairline">
          <tr>
            <th scope="col" className={`${th} w-10 text-right`}>#</th>
            <th scope="col" className={`${th} hidden w-12 sm:table-cell`}><span className="sr-only">Change since yesterday</span>Δ</th>
            <th scope="col" className={th}>Repository</th>
            {sortHeader("stars", "Stars", "text-right")}
            {sortHeader("g7", "7d", "hidden text-right sm:table-cell")}
            <th scope="col" className={`${th} hidden md:table-cell`}>30d trend</th>
            {sortHeader("spd", "Stars/day", "hidden text-right sm:table-cell")}
            {sortHeader("new", "Age", "hidden text-right sm:table-cell")}
          </tr>
        </thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.id} className="group relative border-b border-hairline transition-colors duration-150 hover:bg-hover">
              <td className={`num w-10 px-2 py-3 text-right align-top text-[13px] sm:align-middle ${r.rank <= 3 ? "text-accent font-semibold" : "text-text-2"}`}>{r.rank}</td>
              <td className="num hidden px-2 text-[12px] sm:table-cell"><Delta d={r.delta} /></td>
              <td className="w-full max-w-0 px-2 py-3">
                <div className="flex items-center gap-2 min-w-0">
                  <img src={r.avatar} alt="" width={20} height={20} loading="lazy" className="h-5 w-5 shrink-0 rounded-full opacity-70" />
                  <a href={r.url} className="truncate text-[15px] leading-5 after:absolute after:inset-0" title={r.full_name}>
                    <span className="text-text-3">{r.owner}/</span>
                    <span className="font-medium">{r.name}</span>
                  </a>
                  {r.flags.map((f) => (
                    <span key={f} className="relative z-[1] hidden shrink-0 rounded border border-hairline px-1.5 text-[10px] text-text-3 sm:inline" title="See the method page">
                      {f}
                    </span>
                  ))}
                  {r.leaving && <span className="hidden shrink-0 text-[10px] text-text-3 sm:inline">leaving soon</span>}
                </div>
                {r.description && <p className="mt-0.5 line-clamp-1 text-[13px] leading-[18px] text-text-2">{r.description}</p>}
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-text-3">
                  {r.language && (
                    <span className="flex items-center gap-1">
                      <span className="h-1.5 w-1.5 rounded-full bg-text-3" />
                      {r.language}
                    </span>
                  )}
                  {r.topics.map((t) => <span key={t}>#{t}</span>)}
                  <span className="num sm:hidden"><Gain g={r.g7} /></span>
                  <span className="num sm:hidden"><Delta d={r.delta} /></span>
                  <span className="num sm:hidden">{ageLabel(r.age)}</span>
                  {r.flags.map((f) => <span key={f} className="rounded border border-hairline px-1 sm:hidden">{f}</span>)}
                  <Share r={r} list={list} path={path} />
                </div>
              </td>
              <td className="num px-2 text-right align-top pt-3 text-[13px] sm:align-middle sm:pt-0" aria-label={`${r.stars.toLocaleString("en-US")} stars`} title={r.stars.toLocaleString("en-US")}>
                {compact(r.stars)}
              </td>
              <td className="num hidden px-2 text-right text-[12px] sm:table-cell"><Gain g={r.g7} /></td>
              <td className="hidden px-2 md:table-cell"><Spark data={r.spark} since={trackingSince} /></td>
              <td className="num hidden px-2 text-right text-[13px] text-text-2 sm:table-cell">{compact(Math.round(r.spd))}</td>
              <td className="num hidden px-2 text-right text-[13px] text-text-3 sm:table-cell" title={`created ${r.created}`}>{ageLabel(r.age)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!shown.length && <p className="py-10 text-center text-[13px] text-text-3">No repos match “{q}”.</p>}
    </section>
  );
}
