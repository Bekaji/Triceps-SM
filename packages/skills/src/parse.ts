import { parse as parseYaml } from "yaml";
import { MODALITIES, PLATFORMS, type Skill } from "./types.js";

export class SkillParseError extends Error {}

const NAME_RE = /^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/;
const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const MAX_INSTRUCTIONS = 20_000;

function list(value: unknown, field: string): string[] {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
    throw new SkillParseError(`"${field}" must be a list of strings`);
  }
  return value.map((v) => v.trim().toLowerCase()).filter(Boolean);
}

/**
 * Parse a SKILL.md document: YAML frontmatter + Markdown instructions.
 * Same shape as Claude skills, extended with platform/modality routing.
 */
export function parseSkill(markdown: string, source: Skill["source"] = "user"): Skill {
  const match = FRONTMATTER_RE.exec(markdown.trimStart());
  if (!match) throw new SkillParseError("SKILL.md must start with a --- frontmatter block");

  const meta = parseYaml(match[1] ?? "") as Record<string, unknown> | null;
  if (!meta || typeof meta !== "object") throw new SkillParseError("frontmatter is empty");

  const name = meta.name;
  if (typeof name !== "string" || !NAME_RE.test(name)) {
    throw new SkillParseError("name must be 3-64 chars of lowercase letters, digits and hyphens");
  }
  const description = meta.description;
  if (typeof description !== "string" || description.trim().length < 10) {
    throw new SkillParseError("description must be at least 10 characters");
  }

  const platforms = list(meta.platforms, "platforms");
  const badPlatform = platforms.find((p) => !(PLATFORMS as readonly string[]).includes(p));
  if (badPlatform) throw new SkillParseError(`unknown platform "${badPlatform}"`);

  const modalities = list(meta.modalities, "modalities");
  const badModality = modalities.find((m) => !(MODALITIES as readonly string[]).includes(m));
  if (badModality) throw new SkillParseError(`unknown modality "${badModality}"`);

  const instructions = (match[2] ?? "").trim();
  if (!instructions) throw new SkillParseError("skill has no instructions");
  if (instructions.length > MAX_INSTRUCTIONS) {
    throw new SkillParseError(`instructions exceed ${MAX_INSTRUCTIONS} characters`);
  }

  return {
    name,
    description: description.trim(),
    version: typeof meta.version === "string" ? meta.version : String(meta.version ?? "0.1.0"),
    author: typeof meta.author === "string" ? meta.author : undefined,
    platforms: platforms as Skill["platforms"],
    modalities: modalities as Skill["modalities"],
    triggers: list(meta.triggers, "triggers"),
    instructions,
    source,
  };
}
