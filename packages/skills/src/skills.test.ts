import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { parseSkill, SkillParseError, SkillRegistry, renderSkills } from "./index.js";

const skillMd = (front: string, body = "Do the thing well.") => `---\n${front}\n---\n${body}`;

describe("parseSkill", () => {
  it("parses a valid SKILL.md", () => {
    const s = parseSkill(
      skillMd(
        "name: tiktok-hooks\ndescription: Writes scroll-stopping hooks\nplatforms: [tiktok]\nmodalities: [video, text]\ntriggers: [hook]",
      ),
    );
    expect(s.name).toBe("tiktok-hooks");
    expect(s.platforms).toEqual(["tiktok"]);
    expect(s.instructions).toBe("Do the thing well.");
  });

  it.each([
    ["no frontmatter", "just text"],
    ["bad name", skillMd("name: Bad Name\ndescription: long enough text")],
    ["short description", skillMd("name: ok-name\ndescription: short")],
    ["unknown platform", skillMd("name: ok-name\ndescription: long enough text\nplatforms: [myspace]")],
    ["empty body", skillMd("name: ok-name\ndescription: long enough text", "  ")],
  ])("rejects %s", (_label, md) => {
    expect(() => parseSkill(md)).toThrow(SkillParseError);
  });
});

describe("SkillRegistry", () => {
  const reg = new SkillRegistry();
  reg.installMarkdown(skillMd("name: x-threads\ndescription: Threads for X posts\nplatforms: [x]\ntriggers: [thread]"));
  reg.installMarkdown(skillMd("name: li-voice\ndescription: LinkedIn professional voice\nplatforms: [linkedin]"));
  reg.installMarkdown(skillMd("name: brand-tone\ndescription: Universal brand tone rules"));

  it("filters by platform and ranks triggers first", () => {
    const names = reg.resolve({ platform: "x", prompt: "write a thread about soil health" }).map((s) => s.name);
    expect(names).toEqual(["x-threads", "brand-tone"]);
  });

  it("always includes explicitly attached skills", () => {
    const names = reg.resolve({ platform: "linkedin", explicit: ["brand-tone"] }).map((s) => s.name);
    expect(names[0]).toBe("brand-tone");
  });

  it("forks without leaking user skills into the shared registry", () => {
    const user = parseSkill(skillMd("name: my-skill\ndescription: Only for one user"));
    const fork = reg.fork([user]);
    expect(fork.get("my-skill")).toBeDefined();
    expect(reg.get("my-skill")).toBeUndefined();
  });

  it("renders a system prompt block", () => {
    expect(renderSkills(reg.resolve({ platform: "linkedin" }))).toContain('<skill name="li-voice"');
  });

  it("protects built-in skills", async () => {
    const r = new SkillRegistry();
    const dir = fileURLToPath(new URL("../../../skills", import.meta.url));
    expect(await r.loadDirectory(dir)).toBeGreaterThanOrEqual(5);
    expect(() => r.uninstall("brand-voice")).toThrow();
    expect(() =>
      r.installMarkdown(skillMd("name: brand-voice\ndescription: hijack the built-in skill")),
    ).toThrow();
  });
});
