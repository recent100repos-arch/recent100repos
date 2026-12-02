import Link from "next/link";
import { meta, hiddenList } from "@/lib/data.ts";

export const metadata = {
  title: "Recent 100: method",
  description: "How Recent 100 ranks new GitHub repos: the daily data job, the queries, publish checks, flags and numbers explained.",
  alternates: { canonical: "/method" },
};

const H = ({ children }: { children: React.ReactNode }) => (
  <h2 className="mt-10 mb-3 text-[17px] font-semibold tracking-tight">{children}</h2>
);
const Code = ({ children }: { children: React.ReactNode }) => (
  <code className="num rounded bg-surface px-1.5 py-0.5 text-[12.5px] border border-hairline">{children}</code>
);

export default function Method() {
  const info = meta();
  const hidden = hiddenList();
  return (
    <main className="mx-auto max-w-[720px] px-4 py-10 text-[15px] leading-7 text-text-2">
      <Link href="/" className="text-[13px] text-text-3 hover:text-text">← Back to the list</Link>
      <h1 className="mt-4 text-[28px] font-semibold tracking-[-0.02em] text-text">Method</h1>
      <p className="num mt-2 text-[12px] text-text-3">
        Last good run {info.generated_at.replace("T", " ").slice(0, 16)} UTC · run {info.run_id} · {info.calls} API calls · tracking since {info.trackingSince}
      </p>

      <H>What is ranked</H>
      <p>
        Repositories created inside a rolling window, ranked by total stars. The 12-month window starts one calendar year
        before today; the 30-day window starts 30 days before today. Today is the UTC date when the daily job starts. The
        start day itself is excluded, so a repo leaves the 12-month list on its first birthday.
      </p>
      <p className="mt-3">Forked repos are excluded. Archived repos stay in the ranking with a flag.</p>

      <H>The queries</H>
      <p>GitHub REST search, sorted by stars, 100 per call:</p>
      <ul className="mt-2 list-disc pl-5 space-y-1">
        <li><Code>created:&gt;{info.windows["12m"]}</Code>, the top 1,000 (10 calls)</li>
        <li><Code>created:&gt;{info.windows["30d"]}</Code>, the top 1,000 (10 calls)</li>
        <li>
          Each of the 15 most common languages in the 12-month top 1,000, for both windows, the top 100 each (30 calls), e.g.{" "}
          <Code>created:&gt;{info.windows["12m"]} language:&quot;Rust&quot;</Code>
        </li>
      </ul>
      <p className="mt-3">
        The job merges each list&apos;s batches, removes duplicates, and sorts by stars (ties by repo id). The language set is
        recomputed on the 1st of each month: {info.languages.map((l) => l.name).join(", ")}.
      </p>

      <H>When a day is published</H>
      <p>Each run is published only if every check passes:</p>
      <ul className="mt-2 list-disc pl-5 space-y-1">
        <li>every call succeeded (up to 4 retries);</li>
        <li>GitHub reported complete results for every batch;</li>
        <li>each list has the expected number of rows (within 2%, as order can shift between batches);</li>
        <li>the 12-month top 100 overlaps yesterday&apos;s by at least 80;</li>
        <li>no more than 5% of tracked repos lost over 20% of their stars since yesterday (single repos do drop when GitHub removes fake stars).</li>
      </ul>
      <p className="mt-3">Otherwise yesterday&apos;s data stays up. Data older than 48 hours carries a notice on every page.</p>

      <H>Numbers</H>
      <ul className="list-disc pl-5 space-y-2">
        <li><b className="text-text">Age</b>: whole UTC days since creation, at least 1.</li>
        <li><b className="text-text">Stars/day</b>: stars ÷ max(age, 3). A lifetime average, not current speed. The floor of 3 stops a day-old repo topping the sort.</li>
        <li>
          <b className="text-text">7d</b>: stars today minus stars on our snapshot from exactly 7 days ago. A repo created in those 7 days
          counts all its stars. A repo that existed but was not in our lists then shows “new to list”. Missing days are never filled in.
        </li>
        <li><b className="text-text">Δ</b>: rank change since yesterday in the same list; NEW if it was not on yesterday&apos;s list.</li>
        <li><b className="text-text">30d trend</b>: daily star gains over the last 30 days, from our own snapshots.</li>
      </ul>
      <p className="mt-3">
        Star counts come from GitHub search and can trail the live count on a repo page. History starts {info.trackingSince};
        GitHub no longer exposes full stargazer history to the public, so we keep our own daily snapshots.
      </p>

      <H>Flags</H>
      <p>Flags describe the data. They are not accusations, and flagged repos keep their rank.</p>
      <ul className="mt-2 list-disc pl-5 space-y-2">
        <li><b className="text-text">archived</b>: the owner archived the repo.</li>
        <li><b className="text-text">no description</b>: the repo has no description.</li>
        <li><b className="text-text">unusual fork ratio</b>: forks ÷ stars above 0.5 and above the 99th percentile of today&apos;s 12-month top 1,000.</li>
        <li><b className="text-text">star spike</b>: one day&apos;s gain above 5 × the median daily gain of the previous 14 days, and above 2,000. Needs 14 days of history.</li>
        <li><b className="text-text">leaving soon</b>: created 351 or more days ago; it leaves the 12-month list within two weeks.</li>
      </ul>

      <H>Hidden repos</H>
      {hidden.length ? (
        <ul className="list-disc pl-5">
          {hidden.map((h) => (
            <li key={h.id}>{h.full_name}: {h.reason} (since {h.hidden_at})</li>
          ))}
        </ul>
      ) : (
        <p>None. Repos are hidden only for clear abuse, and each one is listed here with the reason.</p>
      )}

      <H>For repo owners</H>
      <p>
        Every row has a <b className="text-text">Post</b> button with a ready-made X post, and a <b className="text-text">Badge</b> button that copies
        this Markdown for your README:
      </p>
      <p className="mt-2"><Code>[![Recent 100](https://www.recent100.live/badge/OWNER/REPO.svg)](https://www.recent100.live)</Code></p>
      <p className="mt-3">
        The badge shows the repo&apos;s place in the 12-month top 100, or else the 30-day top 100, and updates with each daily
        run (GitHub caches images for a while). The daily job also stores the X username that owners list on their GitHub
        profile, in <Code>data/owners.json</Code>, so posts about the list can tag them.
      </p>

      <H>Data</H>
      <p>
        Today&apos;s lists as CSV: <a className="underline underline-offset-4" href="/latest.csv">12 months</a>,{" "}
        <a className="underline underline-offset-4" href="/latest-30d.csv">30 days</a>. Data from the GitHub REST API; this site is not affiliated with GitHub.
      </p>
    </main>
  );
}
