import Link from "next/link";
import { meta, rows } from "@/lib/data.ts";
import Table from "./Table.tsx";
import Stale from "./Stale.tsx";

type Props = { window: "12m" | "30d"; lang?: string };

export default function Board({ window, lang }: Props) {
  const info = meta();
  const language = lang ? info.languages.find((l) => l.slug === lang) : undefined;
  const key = language ? `${window}:lang:${language.slug}` : window;
  const data = rows(key);
  const base = window === "30d" ? "/30d" : "";
  const time = info.generated_at.slice(11, 16);
  const title = `${window === "12m" ? "Top 100 new repos of the last 12 months" : "Top 100 new repos of the last 30 days"}${language ? ` in ${language.name}` : ""}`;
  const path = `${base}${language ? `/lang/${language.slug}` : ""}` || "/";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: title,
    url: `https://www.recent100.live${path}`,
    itemListElement: data.map((r) => ({ "@type": "ListItem", position: r.rank, name: r.full_name, url: r.url })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="sticky top-0 z-20 border-b border-hairline bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1120px] items-center gap-4 px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="num grid h-6 w-6 place-items-center rounded-md bg-accent text-[11px] font-bold text-bg">100</span>
            <span className="hidden sm:inline">Recent 100</span>
          </Link>
          <nav aria-label="Window" className="relative flex rounded-lg border border-hairline bg-surface p-0.5 text-[13px]">
            {(["12m", "30d"] as const).map((w) => {
              const href = (w === "30d" ? "/30d" : "") + (language ? `/lang/${language.slug}` : "") || "/";
              const active = w === window;
              return (
                <Link
                  key={w}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-1 transition-colors duration-150 ${active ? "bg-hover text-text font-medium shadow-[inset_0_0_0_1px_var(--hairline)]" : "text-text-2 hover:text-text"}`}
                >
                  {w === "12m" ? "12 months" : "30 days"}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1120px] px-4">
        <Stale generatedAt={info.generated_at} />
        <div className="pt-8 pb-5">
          <h1 className="text-[22px] sm:text-[28px] leading-8 font-semibold tracking-[-0.02em]">{title}</h1>
          <p className="num mt-2 text-[12px] text-text-3">
            Updated {info.date} {time} UTC · created after {info.windows[window]} · tracking since {info.trackingSince} ·{" "}
            <Link href="/method" className="underline decoration-hairline underline-offset-4 hover:text-text">method</Link>
          </p>
        </div>

        <nav aria-label="Language" className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-2 text-[12px] [scrollbar-width:none]">
          <Link
            href={base || "/"}
            aria-current={!language ? "page" : undefined}
            className={`shrink-0 rounded-full border px-2.5 py-1 transition-colors ${!language ? "border-accent text-text" : "border-hairline text-text-2 hover:text-text"}`}
          >
            All languages
          </Link>
          {info.languages.map((l) => (
            <Link
              key={l.slug}
              href={`${base}/lang/${l.slug}`}
              aria-current={language?.slug === l.slug ? "page" : undefined}
              className={`shrink-0 rounded-full border px-2.5 py-1 transition-colors ${language?.slug === l.slug ? "border-accent text-text" : "border-hairline text-text-2 hover:text-text"}`}
            >
              {l.name}
            </Link>
          ))}
        </nav>

        <Table
          rows={data}
          trackingSince={info.trackingSince}
          list={`the most-starred new GitHub repos of the last ${window === "12m" ? "12 months" : "30 days"}${language ? ` in ${language.name}` : ""}`}
          path={path}
        />
      </main>
    </>
  );
}
