import type { Platform, PostMetrics } from "@triceps/connectors";

export interface PlatformSummary {
  platform: Platform;
  posts: number;
  impressions: number;
  engagements: number;
  /** engagements / impressions, 0..1 */
  engagementRate: number;
}

export interface Insights {
  totals: { posts: number; impressions: number; engagements: number; engagementRate: number };
  byPlatform: PlatformSummary[];
  /** UTC hours ranked by average engagement rate, best first. */
  bestHoursUtc: { hour: number; engagementRate: number; posts: number }[];
  topPosts: (PostMetrics & { engagementRate: number })[];
  lowSample: boolean;
}

const engagements = (m: PostMetrics) => m.likes + m.comments + m.shares + (m.saves ?? 0);
const rate = (e: number, i: number) => (i > 0 ? e / i : 0);

/** Deterministic analysis — the numbers Claude then explains, never invents. */
export function computeInsights(metrics: PostMetrics[]): Insights {
  const byPlatform = new Map<Platform, PlatformSummary>();
  const byHour = new Map<number, { e: number; i: number; n: number }>();
  let impressions = 0;
  let eng = 0;

  for (const m of metrics) {
    const e = engagements(m);
    impressions += m.impressions;
    eng += e;

    const p = byPlatform.get(m.platform) ?? { platform: m.platform, posts: 0, impressions: 0, engagements: 0, engagementRate: 0 };
    p.posts++;
    p.impressions += m.impressions;
    p.engagements += e;
    byPlatform.set(m.platform, p);

    const hour = new Date(m.publishedAt).getUTCHours();
    const h = byHour.get(hour) ?? { e: 0, i: 0, n: 0 };
    h.e += e;
    h.i += m.impressions;
    h.n++;
    byHour.set(hour, h);
  }

  for (const p of byPlatform.values()) p.engagementRate = rate(p.engagements, p.impressions);

  return {
    totals: { posts: metrics.length, impressions, engagements: eng, engagementRate: rate(eng, impressions) },
    byPlatform: [...byPlatform.values()].sort((a, b) => b.engagementRate - a.engagementRate),
    bestHoursUtc: [...byHour.entries()]
      .map(([hour, h]) => ({ hour, engagementRate: rate(h.e, h.i), posts: h.n }))
      .sort((a, b) => b.engagementRate - a.engagementRate),
    topPosts: metrics
      .map((m) => ({ ...m, engagementRate: rate(engagements(m), m.impressions) }))
      .sort((a, b) => b.engagementRate - a.engagementRate)
      .slice(0, 5),
    lowSample: metrics.length < 5,
  };
}
