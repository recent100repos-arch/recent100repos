"use client";
import { useEffect, useState } from "react";

// Static pages can't know how old they are, so the browser checks.
export default function Stale({ generatedAt }: { generatedAt: string }) {
  const [days, setDays] = useState(0);
  useEffect(() => {
    const hours = (Date.now() - Date.parse(generatedAt)) / 3_600_000;
    if (hours >= 48) setDays(Math.floor(hours / 24));
  }, [generatedAt]);
  if (!days) return null;
  return (
    <p role="status" className="mt-4 rounded-lg border border-hairline bg-surface px-4 py-2 text-[13px] text-text-2">
      Data is {days} days old. The daily update has not run since {generatedAt.slice(0, 10)}.
    </p>
  );
}
