import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseSkill } from "./parse.js";
import type { Skill, SkillManifest, SkillQuery } from "./types.js";

/**
 * Holds installed skills and picks the ones relevant to a task.
 *
 * Like Claude, only manifests are cheap to list; a skill's instructions are
 * injected into the prompt only when it is selected for the task at hand.
 */
export class SkillRegistry {
  private skills = new Map<string, Skill>();

  /** A copy for one request: shared built-ins plus that user's own skills, without touching this registry. */
  fork(extra: Skill[] = []): SkillRegistry {
    const copy = new SkillRegistry();
    for (const s of this.skills.values()) copy.skills.set(s.name, s);
    for (const s of extra) copy.install(s);
    return copy;
  }

  install(skill: Skill): void {
    const existing = this.skills.get(skill.name);
    if (existing?.source === "builtin" && skill.source !== "builtin") {
      throw new Error(`"${skill.name}" is a built-in skill and cannot be overridden`);
    }
    this.skills.set(skill.name, skill);
  }

  installMarkdown(markdown: string, source: Skill["source"] = "user"): Skill {
    const skill = parseSkill(markdown, source);
    this.install(skill);
    return skill;
  }

  uninstall(name: string): boolean {
    const skill = this.skills.get(name);
    if (skill?.source === "builtin") throw new Error(`"${name}" is a built-in skill`);
    return this.skills.delete(name);
  }

  get(name: string): Skill | undefined {
    return this.skills.get(name);
  }

  /** Every installed skill without its instructions, plus where it came from. */
  list(): (SkillManifest & { source: Skill["source"] })[] {
    return [...this.skills.values()].map(({ instructions: _i, ...manifest }) => manifest);
  }

  /** Load every `<dir>/<skill>/SKILL.md` below a directory. */
  async loadDirectory(dir: string, source: Skill["source"] = "builtin"): Promise<number> {
    const entries = await readdir(dir, { withFileTypes: true });
    let count = 0;
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const md = await readFile(join(dir, entry.name, "SKILL.md"), "utf8").catch(() => null);
      if (md === null) continue;
      this.install(parseSkill(md, source));
      count++;
    }
    return count;
  }

  /** Select skills for a task, best match first. */
  resolve(query: SkillQuery, limit = 4): Skill[] {
    const prompt = (query.prompt ?? "").toLowerCase();
    const explicit = new Set(query.explicit ?? []);
    const scored: { skill: Skill; score: number }[] = [];

    for (const skill of this.skills.values()) {
      if (query.platform && skill.platforms.length && !skill.platforms.includes(query.platform)) continue;
      if (query.modality && skill.modalities.length && !skill.modalities.includes(query.modality)) continue;

      let score = 0;
      if (explicit.has(skill.name)) score += 100;
      if (query.platform && skill.platforms.includes(query.platform)) score += 3;
      if (query.modality && skill.modalities.includes(query.modality)) score += 2;
      for (const t of skill.triggers) if (prompt.includes(t)) score += 5;
      // Universal skills (no platform/modality filter) ride along at low priority.
      if (!skill.platforms.length && !skill.modalities.length) score += 1;

      if (score > 0) scored.push({ skill, score });
    }

    return scored
      .sort((a, b) => b.score - a.score || a.skill.name.localeCompare(b.skill.name))
      .slice(0, limit)
      .map((s) => s.skill);
  }
}

/** Render selected skills as a system-prompt section. */
export function renderSkills(skills: Skill[]): string {
  if (!skills.length) return "";
  const body = skills
    .map((s) => `<skill name="${s.name}" version="${s.version}">\n${s.instructions}\n</skill>`)
    .join("\n\n");
  return `The following Triceps skills are active for this task. Follow them.\n\n${body}`;
}
