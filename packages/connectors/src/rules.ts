export type Platform = "facebook" | "instagram" | "x" | "linkedin" | "tiktok";
export type MediaKind = "image" | "video" | "audio";

export interface PlatformRules {
  label: string;
  network: "meta" | "x" | "linkedin" | "tiktok";
  maxTextLength: number;
  /** Can a post be text only, with no media? */
  textOnly: boolean;
  maxImages: number;
  /** Longest video Triceps will publish here (Triceps caps every video at 60s). */
  maxVideoSeconds: number;
}

/** Triceps produces short-form video only. */
export const TRICEPS_MAX_VIDEO_SECONDS = 60;

export const PLATFORM_RULES: Record<Platform, PlatformRules> = {
  facebook: { label: "Facebook", network: "meta", maxTextLength: 63_206, textOnly: true, maxImages: 10, maxVideoSeconds: 60 },
  instagram: { label: "Instagram", network: "meta", maxTextLength: 2_200, textOnly: false, maxImages: 10, maxVideoSeconds: 60 },
  x: { label: "X", network: "x", maxTextLength: 280, textOnly: true, maxImages: 4, maxVideoSeconds: 60 },
  linkedin: { label: "LinkedIn", network: "linkedin", maxTextLength: 3_000, textOnly: true, maxImages: 9, maxVideoSeconds: 60 },
  tiktok: { label: "TikTok", network: "tiktok", maxTextLength: 2_200, textOnly: false, maxImages: 35, maxVideoSeconds: 60 },
};

export interface MediaAsset {
  kind: MediaKind;
  url: string;
  durationSeconds?: number;
}

export interface PostDraft {
  text: string;
  media: MediaAsset[];
}

export interface ValidationIssue {
  platform: Platform;
  code: "TEXT_TOO_LONG" | "MEDIA_REQUIRED" | "TOO_MANY_IMAGES" | "VIDEO_TOO_LONG" | "MIXED_MEDIA" | "EMPTY";
  message: string;
}

/** Check a draft against a platform's rules before it is scheduled. */
export function validatePost(draft: PostDraft, platform: Platform): ValidationIssue[] {
  const r = PLATFORM_RULES[platform];
  const issues: ValidationIssue[] = [];
  const add = (code: ValidationIssue["code"], message: string) => issues.push({ platform, code, message });

  const images = draft.media.filter((m) => m.kind === "image");
  const videos = draft.media.filter((m) => m.kind === "video");

  if (!draft.text.trim() && draft.media.length === 0) add("EMPTY", "Post has no text or media");
  // Count code points, not UTF-16 units, so emoji count as one character.
  if ([...draft.text].length > r.maxTextLength) {
    add("TEXT_TOO_LONG", `${r.label} allows ${r.maxTextLength} characters`);
  }
  if (!r.textOnly && images.length === 0 && videos.length === 0) {
    add("MEDIA_REQUIRED", `${r.label} posts need an image or video`);
  }
  if (images.length > r.maxImages) add("TOO_MANY_IMAGES", `${r.label} allows ${r.maxImages} images`);
  if (images.length && videos.length) add("MIXED_MEDIA", "Combine images or a video, not both");
  for (const v of videos) {
    if (v.durationSeconds === undefined || v.durationSeconds > r.maxVideoSeconds) {
      add("VIDEO_TOO_LONG", `Videos must be under ${r.maxVideoSeconds}s`);
    }
  }
  return issues;
}
