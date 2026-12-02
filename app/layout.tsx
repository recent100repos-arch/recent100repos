import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.recent100.live"),
  title: "Recent 100: the most-starred new repos",
  description: "The 100 most-starred repositories created in the last 12 months and the last 30 days, refreshed daily from GitHub data.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <a href="#list" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 bg-surface px-3 py-2">
          Skip to the list
        </a>
        {children}
        <footer className="mx-auto max-w-[1120px] px-4 py-10 text-[13px] text-text-3 flex flex-wrap gap-x-6 gap-y-2 border-t border-hairline mt-10">
          <span>Data from the GitHub REST API. Not affiliated with GitHub.</span>
          <Link href="/method" className="hover:text-text">Method</Link>
          <a href="/latest.csv" className="hover:text-text">CSV (12 months)</a>
          <a href="/latest-30d.csv" className="hover:text-text">CSV (30 days)</a>
        </footer>
      </body>
    </html>
  );
}
