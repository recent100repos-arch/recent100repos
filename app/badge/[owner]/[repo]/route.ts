import { badgeSvg, badgeValue } from "@/lib/badge.ts";
import { badgeLookup } from "@/lib/data.ts";

// Ranked repos are built at deploy time; any other repo is rendered once on request and cached until the next deploy.
export const dynamic = "force-static";
export const generateStaticParams = () => badgeLookup().ranked.map((full) => {
  const [owner, repo] = full.split("/");
  return { owner, repo: `${repo}.svg` };
});

export async function GET(_: Request, { params }: { params: Promise<{ owner: string; repo: string }> }) {
  const { owner, repo } = await params;
  const { ids, lists } = badgeLookup();
  const id = ids.get(`${owner}/${repo.replace(/\.svg$/, "")}`.toLowerCase());
  return new Response(badgeSvg(badgeValue(id, lists)), {
    headers: { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
