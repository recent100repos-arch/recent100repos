import { notFound } from "next/navigation";
import Board from "@/components/Board.tsx";
import { meta } from "@/lib/data.ts";

export const dynamicParams = false;
export function generateStaticParams() {
  return meta().languages.map((l) => ({ lang: l.slug }));
}
export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const name = meta().languages.find((l) => l.slug === lang)?.name;
  return { title: `Recent 100: top new ${name} repos (30 days)` };
}
export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  if (!meta().languages.some((l) => l.slug === lang)) notFound();
  return <Board window="30d" lang={lang} />;
}
