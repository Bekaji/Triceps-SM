export const PLATFORMS = ["facebook", "instagram", "x", "linkedin", "tiktok"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const MODALITIES = ["text", "image", "voice", "video", "analysis"] as const;
export type Modality = (typeof MODALITIES)[number];

/** Lightweight metadata — always loaded, used to decide which skills apply. */
export interface SkillManifest {
  name: string;
  description: string;
  version: string;
  author?: string;
  /** Empty = applies to every platform. */
  platforms: Platform[];
  /** Empty = applies to every modality. */
  modalities: Modality[];
  /** Keywords that make this skill relevant to a request. */
  triggers: string[];
}

/** Full skill — manifest plus the instructions injected into the model. */
export interface Skill extends SkillManifest {
  instructions: string;
  source: "builtin" | "user" | "marketplace";
}

export interface SkillQuery {
  platform?: Platform;
  modality?: Modality;
  prompt?: string;
  /** Skills the user explicitly attached; always included if installed. */
  explicit?: string[];
}
