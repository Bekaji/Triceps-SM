import Anthropic from "@anthropic-ai/sdk";
import { PLATFORM_RULES, type Platform } from "@triceps/connectors";
import { renderSkills, type SkillRegistry } from "@triceps/skills";
import type { Insights } from "./analytics.js";

export const TRICEPS_MODEL = "claude-opus-5-5";

const TRICEPS_SYSTEM = `You are Triceps, an AI social media manager with three heads: Analyse, Create, Publish.
You write for the account owner, in their voice, for the platform named in each request.
Never invent facts, numbers, quotes, partners or events. Mark anything that needs a source with [SOURCE NEEDED].
Respect each platform's length limit exactly.`;

export interface BrandProfile {
  name: string;
  about: string;
  audience?: string;
  voice?: string;
  /** A few of the user's best past posts, used as style examples. */
  examplePosts?: string[];
}

export interface DraftRequest {
  brief: string;
  platforms: Platform[];
  brand: BrandProfile;
  variants?: number;
  /** Skills the user attached to this request by name. */
  skills?: string[];
}

export interface DraftVariant {
  platform: Platform;
  text: string;
  hashtags: string[];
  imagePrompt?: string;
  videoScript?: string;
}

const DRAFT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["drafts"],
  properties: {
    drafts: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["platform", "text", "hashtags"],
        properties: {
          platform: { type: "string", enum: ["facebook", "instagram", "x", "linkedin", "tiktok"] },
          text: { type: "string" },
          hashtags: { type: "array", items: { type: "string" } },
          imagePrompt: { type: "string" },
          videoScript: { type: "string" },
        },
      },
    },
  },
} as const;

export class RefusedError extends Error {}

/** The Create and Analyse heads, backed by Claude and the user's skills. */
export class TricepsEngine {
  constructor(
    private readonly skills: SkillRegistry,
    private readonly client: Anthropic = new Anthropic(),
    private readonly model: string = TRICEPS_MODEL,
  ) {}

  private systemFor(brand: BrandProfile, skillText: string): string {
    const examples = (brand.examplePosts ?? []).map((p, i) => `<example n="${i + 1}">${p}</example>`).join("\n");
    return [
      TRICEPS_SYSTEM,
      `<brand>\nName: ${brand.name}\nAbout: ${brand.about}\nAudience: ${brand.audience ?? "not specified"}\nVoice: ${brand.voice ?? "match the examples"}\n${examples}\n</brand>`,
      skillText,
    ]
      .filter(Boolean)
      .join("\n\n");
  }

  private async call(system: string, user: string, json: boolean, effort: "low" | "medium" | "high") {
    const response = await this.client.beta.messages.create({
      model: this.model,
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: json
        ? { effort, format: { type: "json_schema", schema: DRAFT_SCHEMA } }
        : { effort },
      system,
      messages: [{ role: "user", content: user }],
    });

    if (response.stop_reason === "refusal") throw new RefusedError("The request was declined by the model");
    return response.content
      .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
  }

  /** Create head: platform-ready drafts in the user's voice. */
  async draft(req: DraftRequest): Promise<DraftVariant[]> {
    const skillSet = new Map<string, ReturnType<SkillRegistry["resolve"]>[number]>();
    for (const platform of req.platforms) {
      for (const s of this.skills.resolve({ platform, modality: "text", prompt: req.brief, explicit: req.skills })) {
        skillSet.set(s.name, s);
      }
    }
    const limits = req.platforms
      .map((p) => `- ${p}: max ${PLATFORM_RULES[p].maxTextLength} characters${PLATFORM_RULES[p].textOnly ? "" : ", needs an imagePrompt or videoScript"}`)
      .join("\n");
    const user = `Brief:\n${req.brief}\n\nWrite ${req.variants ?? 1} draft(s) for each platform:\n${limits}\nVideo scripts must run under 60 seconds.`;

    const raw = await this.call(this.systemFor(req.brand, renderSkills([...skillSet.values()])), user, true, "medium");
    const parsed = JSON.parse(raw) as { drafts: DraftVariant[] };
    return parsed.drafts.filter((d) => req.platforms.includes(d.platform));
  }

  /** Analyse head: explain computed insights in plain language. */
  async explain(insights: Insights, brand: BrandProfile): Promise<string> {
    const skills = this.skills.resolve({ modality: "analysis", prompt: "analyse performance insights" });
    const user = `Here are computed metrics for the last period (JSON). Explain them for the account owner.\n\n${JSON.stringify(insights)}`;
    return this.call(this.systemFor(brand, renderSkills(skills)), user, false, "low");
  }
}
