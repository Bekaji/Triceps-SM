import { TRICEPS_MAX_VIDEO_SECONDS } from "@triceps/connectors";
import { assertConsent, type LikenessProfile } from "./consent.js";

/**
 * Provider interfaces for non-text media. Triceps stays vendor-neutral:
 * plug in any image, text-to-speech or video model behind these.
 */

export interface GeneratedMedia {
  url: string;
  mimeType: string;
  durationSeconds?: number;
  /** Provenance label, e.g. "AI-generated with Triceps". Platforms may require disclosure. */
  disclosure: string;
}

export interface ImageProvider {
  generate(req: { prompt: string; aspectRatio: "1:1" | "4:5" | "9:16" | "16:9" }): Promise<GeneratedMedia>;
}

export interface VoiceProvider {
  train(samples: string[]): Promise<{ providerModelId: string }>;
  speak(req: { providerModelId: string; script: string }): Promise<GeneratedMedia>;
}

export interface VideoProvider {
  train(samples: string[]): Promise<{ providerModelId: string }>;
  render(req: {
    script: string;
    providerModelId?: string;
    voiceTrack?: GeneratedMedia;
    maxSeconds: number;
    aspectRatio: "9:16" | "1:1" | "16:9";
  }): Promise<GeneratedMedia>;
}

export const AI_DISCLOSURE = "AI-generated with Triceps";
const WORDS_PER_SECOND = 2.5;

export function estimateSpokenSeconds(script: string): number {
  const words = script.trim().split(/\s+/).filter(Boolean).length;
  return Math.ceil(words / WORDS_PER_SECOND);
}

export class MediaStudio {
  constructor(
    private readonly providers: { image?: ImageProvider; voice?: VoiceProvider; video?: VideoProvider },
  ) {}

  async image(prompt: string, aspectRatio: "1:1" | "4:5" | "9:16" | "16:9" = "1:1") {
    if (!this.providers.image) throw new Error("No image provider configured");
    return this.providers.image.generate({ prompt, aspectRatio });
  }

  async voiceover(userId: string, profile: LikenessProfile, script: string) {
    if (!this.providers.voice) throw new Error("No voice provider configured");
    assertConsent(profile, userId, "voice");
    if (!profile.providerModelId) throw new Error("Voice model is still training");
    return this.providers.voice.speak({ providerModelId: profile.providerModelId, script });
  }

  /** Short video, always under 60s. Uses the user's likeness only with consent. */
  async shortVideo(params: {
    userId: string;
    script: string;
    likeness?: LikenessProfile;
    voice?: LikenessProfile;
    aspectRatio?: "9:16" | "1:1" | "16:9";
  }) {
    if (!this.providers.video) throw new Error("No video provider configured");
    const seconds = estimateSpokenSeconds(params.script);
    if (seconds >= TRICEPS_MAX_VIDEO_SECONDS) {
      throw new Error(`Script runs ~${seconds}s; Triceps videos must be under ${TRICEPS_MAX_VIDEO_SECONDS}s`);
    }
    if (params.likeness) assertConsent(params.likeness, params.userId, "video");
    const voiceTrack = params.voice ? await this.voiceover(params.userId, params.voice, params.script) : undefined;
    const video = await this.providers.video.render({
      script: params.script,
      providerModelId: params.likeness?.providerModelId,
      voiceTrack,
      maxSeconds: TRICEPS_MAX_VIDEO_SECONDS - 1,
      aspectRatio: params.aspectRatio ?? "9:16",
    });
    if ((video.durationSeconds ?? Infinity) >= TRICEPS_MAX_VIDEO_SECONDS) {
      throw new Error("Provider returned a video over the 60s limit");
    }
    return video;
  }
}
