// Public formulas. The method page quotes these; keep them in sync.

const DAY = 86_400_000;

export const utcDate = (d: Date) => d.toISOString().slice(0, 10);

export function addDays(date: string, n: number): string {
  return utcDate(new Date(Date.parse(date + "T00:00:00Z") + n * DAY));
}

// Window start: today minus one calendar year (or 30 days). Queries use created:>start.
export function windowStart(today: string, window: "12m" | "30d"): string {
  if (window === "30d") return addDays(today, -30);
  const [y, m, d] = today.split("-").map(Number);
  const start = new Date(Date.UTC(y - 1, m - 1, d));
  // Feb 29 has no match a year earlier: Date.UTC rolls it to Mar 1, step back to Feb 28.
  if (start.getUTCMonth() !== m - 1) start.setUTCDate(0);
  return utcDate(start);
}

export function ageDays(createdAt: string, today: string): number {
  const days = Math.floor((Date.parse(today + "T00:00:00Z") - Date.parse(createdAt.slice(0, 10) + "T00:00:00Z")) / DAY);
  return Math.max(1, days);
}

// Lifetime average; the floor of 3 stops a 1-day-old repo topping the sort.
export const starsPerDay = (stars: number, age: number) => stars / Math.max(age, 3);

// Gain over `days`. null = existed but untracked then ("new to list").
export function gain(
  stars: number,
  createdAt: string,
  today: string,
  days: number,
  starsThen: number | undefined,
): number | null {
  if (starsThen !== undefined) return stars - starsThen;
  if (createdAt.slice(0, 10) > addDays(today, -days)) return stars;
  return null;
}

// Positive = moved up. null = new to the list.
export const rankChange = (rankToday: number, rankYesterday: number | undefined) =>
  rankYesterday === undefined ? null : rankYesterday - rankToday;

export function percentile(values: number[], p: number): number {
  if (!values.length) return Infinity;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(p * s.length))];
}

// Unusual fork ratio: forks/stars above 0.5 and above the 99th percentile of the 12m top 1,000.
export const forkRatioThreshold = (ratios: number[]) => Math.max(0.5, percentile(ratios, 0.99));

export const unusualForkRatio = (forks: number, stars: number, threshold: number) =>
  stars > 0 && forks / stars > threshold;

// Star spike: one day's gain above max(5 x median of the previous 14 daily gains, 2,000).
// Needs all 14 previous gains.
export function starSpike(todayGain: number, previous14: number[]): boolean {
  if (previous14.length < 14) return false;
  const s = [...previous14].sort((a, b) => a - b);
  const median = (s[6] + s[7]) / 2;
  return todayGain > Math.max(5 * median, 2000);
}

export const leavingSoon = (createdAt: string, today: string) => createdAt.slice(0, 10) <= addDays(today, -351);
