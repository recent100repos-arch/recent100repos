// Shields-style two-part SVG badge for README files.
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// shortcut: width is estimated at ~6.6px per char of 11px Verdana, fine for short labels.
const width = (s: string) => Math.round(s.length * 6.6) + 12;

export function badgeSvg(value: string, label = "recent100"): string {
  const lw = width(label);
  const vw = width(value);
  const w = lw + vw;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="20" role="img" aria-label="${esc(label)}: ${esc(value)}"><title>${esc(label)}: ${esc(value)}</title><clipPath id="r"><rect width="${w}" height="20" rx="3"/></clipPath><g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#111113"/><rect x="${lw}" width="${vw}" height="20" fill="#f5b83d"/></g><g font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle"><text x="${lw / 2}" y="14" fill="#ededef">${esc(label)}</text><text x="${lw + vw / 2}" y="14" fill="#0a0a0b">${esc(value)}</text></g></svg>`;
}

// Best placing: the 12-month top 100 first, then the 30-day top 100.
export function badgeValue(id: number | undefined, lists: Record<string, number[]>): string {
  if (id !== undefined) {
    const y = (lists["12m"] ?? []).slice(0, 100).indexOf(id);
    if (y >= 0) return `#${y + 1} · 12 months`;
    const m = (lists["30d"] ?? []).slice(0, 100).indexOf(id);
    if (m >= 0) return `#${m + 1} · 30 days`;
  }
  return "not in top 100";
}
