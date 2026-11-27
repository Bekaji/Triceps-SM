/**
 * A video edit is a small JSON "edit project". The original footage is never
 * changed: the app previews the project live, and the server renders it to an
 * MP4 with FFmpeg (see render.ts). Everything Triceps publishes is under 60s.
 */

export const MAX_SECONDS = 60;
export const MIN_CLIP_SECONDS = 0.3;
export const MAX_CLIPS = 30;
export const MAX_TEXTS = 20;
export const MAX_TEXT_CHARS = 120;
export const FADE_SECONDS = 0.4;

export type Aspect = "9:16" | "1:1" | "4:5" | "16:9";
export const OUTPUT_SIZE: Record<Aspect, { w: number; h: number }> = {
  "9:16": { w: 1080, h: 1920 },
  "1:1": { w: 1080, h: 1080 },
  "4:5": { w: 1080, h: 1350 },
  "16:9": { w: 1920, h: 1080 },
};

export type Look = "none" | "warm" | "cool" | "mono" | "vivid";

export interface Clip {
  id: string;
  assetId: string;
  /** Trim start and end, in seconds of the source video. */
  in: number;
  out: number;
  /** 0.5 (slow motion) to 2 (fast). */
  speed: number;
  /** Fade in from black at the start of this clip. */
  fadeIn?: boolean;
}

export interface TextOverlay {
  id: string;
  text: string;
  /** Seconds on the finished timeline. */
  start: number;
  end: number;
  position: "top" | "center" | "bottom";
  style: "plain" | "box";
  /** #RRGGBB */
  color: string;
}

export interface AudioTrack {
  assetId: string;
  /** 0 to 2, where 1 is the original level. */
  volume: number;
  /** Seconds into the audio file to start from. */
  offset?: number;
}

export interface EditProject {
  version: 1;
  aspect: Aspect;
  look: Look;
  clips: Clip[];
  texts: TextOverlay[];
  /** Captions are timed text shown at the bottom, usually from speech-to-text. */
  captions: { start: number; end: number; text: string }[];
  audio: {
    /** Volume of the clips' own sound, 0 to mute. */
    originalVolume: number;
    music?: AudioTrack;
    voiceover?: AudioTrack;
  };
}

export interface SourceAsset {
  kind: "video" | "audio";
  /** Absolute path on the render worker. */
  path: string;
  durationSeconds: number;
  hasAudio: boolean;
}

export type Assets = Record<string, SourceAsset>;

export interface ProjectIssue {
  code:
    | "NO_CLIPS"
    | "TOO_MANY_CLIPS"
    | "UNKNOWN_ASSET"
    | "WRONG_ASSET_KIND"
    | "BAD_TRIM"
    | "CLIP_TOO_SHORT"
    | "BAD_SPEED"
    | "TOO_LONG"
    | "TOO_MANY_TEXTS"
    | "TEXT_TOO_LONG"
    | "TEXT_OUT_OF_RANGE"
    | "BAD_COLOR"
    | "BAD_VOLUME";
  message: string;
  /** The clip, text or track the issue is about. */
  ref?: string;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export function clipDuration(c: Pick<Clip, "in" | "out" | "speed">): number {
  return round((c.out - c.in) / c.speed);
}

/** Length of the finished video, in seconds. */
export function timelineDuration(project: Pick<EditProject, "clips">): number {
  return round(project.clips.reduce((sum, c) => sum + clipDuration(c), 0));
}

/** Where each clip starts on the finished timeline. */
export function clipStarts(project: Pick<EditProject, "clips">): number[] {
  const starts: number[] = [];
  let t = 0;
  for (const c of project.clips) {
    starts.push(round(t));
    t += clipDuration(c);
  }
  return starts;
}

/** Check a project before preview or render. An empty list means it can be rendered. */
export function validateProject(project: EditProject, assets: Assets): ProjectIssue[] {
  const issues: ProjectIssue[] = [];
  const add = (code: ProjectIssue["code"], message: string, ref?: string) => issues.push({ code, message, ref });

  if (project.clips.length === 0) add("NO_CLIPS", "Add at least one clip");
  if (project.clips.length > MAX_CLIPS) add("TOO_MANY_CLIPS", `Use at most ${MAX_CLIPS} clips`);

  for (const c of project.clips) {
    const asset = assets[c.assetId];
    if (!asset) {
      add("UNKNOWN_ASSET", "This clip's video is missing", c.id);
      continue;
    }
    if (asset.kind !== "video") add("WRONG_ASSET_KIND", "A clip must be a video", c.id);
    if (!(c.speed >= 0.5 && c.speed <= 2)) add("BAD_SPEED", "Speed must be between 0.5x and 2x", c.id);
    if (!(c.in >= 0 && c.out <= asset.durationSeconds + 0.001 && c.out > c.in)) {
      add("BAD_TRIM", "Trim points are outside the video", c.id);
    } else if (clipDuration(c) < MIN_CLIP_SECONDS) {
      add("CLIP_TOO_SHORT", `Clips must be at least ${MIN_CLIP_SECONDS}s`, c.id);
    }
  }

  const total = timelineDuration(project);
  if (total >= MAX_SECONDS) {
    add("TOO_LONG", `The video is ${total.toFixed(1)}s. Triceps videos must be under ${MAX_SECONDS}s`);
  }

  const overlays = [...project.texts, ...project.captions.map((c, i) => ({ ...c, id: `caption-${i}` }))];
  if (project.texts.length > MAX_TEXTS) add("TOO_MANY_TEXTS", `Use at most ${MAX_TEXTS} text overlays`);
  for (const t of overlays) {
    if (!t.text.trim() || [...t.text].length > MAX_TEXT_CHARS) {
      add("TEXT_TOO_LONG", `Text must be 1 to ${MAX_TEXT_CHARS} characters`, t.id);
    }
    if (!(t.start >= 0 && t.end > t.start && t.end <= total + 0.001)) {
      add("TEXT_OUT_OF_RANGE", "Text must start and end inside the video", t.id);
    }
  }
  for (const t of project.texts) {
    if (!/^#[0-9a-fA-F]{6}$/.test(t.color)) add("BAD_COLOR", "Colour must look like #FFFFFF", t.id);
  }

  const vol = (v: number) => v >= 0 && v <= 2;
  if (!vol(project.audio.originalVolume)) add("BAD_VOLUME", "Volume must be between 0 and 2", "original");
  for (const key of ["music", "voiceover"] as const) {
    const track = project.audio[key];
    if (!track) continue;
    const asset = assets[track.assetId];
    if (!asset) add("UNKNOWN_ASSET", `The ${key} file is missing`, key);
    else if (!asset.hasAudio) add("WRONG_ASSET_KIND", `The ${key} file has no sound`, key);
    if (!vol(track.volume)) add("BAD_VOLUME", "Volume must be between 0 and 2", key);
  }
  return issues;
}

/** A new project from one uploaded video: the whole clip, at normal speed. */
export function projectFromVideo(assetId: string, asset: SourceAsset, aspect: Aspect = "9:16"): EditProject {
  return {
    version: 1,
    aspect,
    look: "none",
    clips: [{ id: "c1", assetId, in: 0, out: Math.min(asset.durationSeconds, MAX_SECONDS - 0.5), speed: 1 }],
    texts: [],
    captions: [],
    audio: { originalVolume: 1 },
  };
}
