export type Platform = "facebook" | "instagram" | "x" | "linkedin" | "tiktok";
export const PLATFORMS: Platform[] = ["linkedin", "x", "facebook", "instagram", "tiktok"];

export interface MediaAsset {
  kind: "image" | "video" | "audio";
  url: string;
  durationSeconds?: number;
}

export interface Post {
  id: string;
  platform: Platform;
  accountId: string;
  text: string;
  media: MediaAsset[];
  publishAt: string;
  status: "scheduled" | "publishing" | "published" | "failed" | "cancelled";
  attempts: number;
  externalPostId: string | null;
  url: string | null;
  error: string | null;
}

export interface Account {
  id: string;
  platform: Platform;
  handle: string;
  connectedAt: string;
}

export interface SkillInfo {
  name: string;
  description: string;
  version: string;
  platforms: Platform[];
  modalities: string[];
  triggers: string[];
  source: "builtin" | "user" | "marketplace";
}

export interface Draft {
  platform: Platform;
  text: string;
  hashtags: string[];
  imagePrompt?: string;
  videoScript?: string;
}

export interface Insights {
  totals: { posts: number; impressions: number; engagements: number; engagementRate: number };
  byPlatform: { platform: Platform; posts: number; impressions: number; engagements: number; engagementRate: number }[];
  bestHoursUtc: { hour: number; engagementRate: number; posts: number }[];
  topPosts: { externalPostId: string; platform: Platform; publishedAt: string; impressions: number; engagementRate: number }[];
  lowSample: boolean;
}
