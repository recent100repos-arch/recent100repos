import type { MetadataRoute } from "next";
import { meta } from "@/lib/data.ts";

const base = "https://www.recent100.live";

export default function sitemap(): MetadataRoute.Sitemap {
  const { languages, generated_at } = meta();
  const lastModified = new Date(generated_at);

  const entries: MetadataRoute.Sitemap = [
    { url: base, lastModified, changeFrequency: "daily", priority: 1 },
    { url: `${base}/30d`, lastModified, changeFrequency: "daily", priority: 0.9 },
    { url: `${base}/method`, lastModified, changeFrequency: "monthly", priority: 0.3 },
  ];

  for (const l of languages) {
    entries.push({ url: `${base}/lang/${l.slug}`, lastModified, changeFrequency: "daily", priority: 0.7 });
    entries.push({ url: `${base}/30d/lang/${l.slug}`, lastModified, changeFrequency: "daily", priority: 0.6 });
  }

  return entries;
}
