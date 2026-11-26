import { describe, expect, it, vi } from "vitest";
import type Anthropic from "@anthropic-ai/sdk";
import { SandboxConnector } from "@triceps/connectors";
import { SkillRegistry } from "@triceps/skills";
import {
  assertConsent,
  computeInsights,
  ConsentError,
  grantConsent,
  MediaStudio,
  revokeConsent,
  TricepsEngine,
  type LikenessProfile,
} from "./index.js";

const profile = (over: Partial<LikenessProfile> = {}): LikenessProfile => ({
  id: "lp1",
  userId: "u1",
  kind: "voice",
  sampleIds: ["s1"],
  providerModelId: "vm1",
  consent: null,
  ...over,
});

describe("consent", () => {
  it("blocks cloning without consent, with revoked consent, or for another user", () => {
    expect(() => assertConsent(profile(), "u1", "voice")).toThrow(ConsentError);
    const granted = grantConsent(profile(), "Test User");
    expect(() => assertConsent(granted, "u1", "voice")).not.toThrow();
    expect(() => assertConsent(granted, "u2", "voice")).toThrow(/another user/);
    expect(() => assertConsent(revokeConsent(granted), "u1", "voice")).toThrow(ConsentError);
  });

  it("refuses scripts that would run 60s or longer", async () => {
    const studio = new MediaStudio({ video: { train: vi.fn(), render: vi.fn() } });
    const script = "word ".repeat(150);
    await expect(studio.shortVideo({ userId: "u1", script })).rejects.toThrow(/under 60s/);
  });
});

describe("computeInsights", () => {
  it("ranks posting hours by engagement rate", async () => {
    const sandbox = new SandboxConnector();
    const [account] = await sandbox.exchangeCode();
    const metrics = await sandbox.fetchMetrics(account!, new Date("2026-11-01T00:00:00Z"));
    const insights = computeInsights(metrics);
    expect(insights.totals.posts).toBe(12);
    expect(insights.lowSample).toBe(false);
    expect(insights.bestHoursUtc).toHaveLength(3);
    expect(insights.topPosts[0]!.engagementRate).toBeGreaterThanOrEqual(insights.topPosts[4]!.engagementRate);
  });
});

describe("TricepsEngine.draft", () => {
  it("injects matching skills and parses structured drafts", async () => {
    const skills = new SkillRegistry();
    skills.installMarkdown("---\nname: li-voice\ndescription: LinkedIn professional voice\nplatforms: [linkedin]\n---\nBe credible.");
    const create = vi.fn().mockResolvedValue({
      stop_reason: "end_turn",
      content: [{ type: "text", text: JSON.stringify({ drafts: [{ platform: "linkedin", text: "Hello", hashtags: [] }] }) }],
    });
    const client = { beta: { messages: { create } } } as unknown as Anthropic;
    const engine = new TricepsEngine(skills, client);

    const drafts = await engine.draft({ brief: "Announce our forum", platforms: ["linkedin"], brand: { name: "NABG", about: "Agribusiness" } });

    expect(drafts).toEqual([{ platform: "linkedin", text: "Hello", hashtags: [] }]);
    const params = create.mock.calls[0]![0];
    expect(params.model).toBe("claude-opus-5-5");
    expect(params.system).toContain('<skill name="li-voice"');
  });

  it("surfaces refusals", async () => {
    const client = { beta: { messages: { create: vi.fn().mockResolvedValue({ stop_reason: "refusal", content: [] }) } } } as unknown as Anthropic;
    const engine = new TricepsEngine(new SkillRegistry(), client);
    await expect(engine.draft({ brief: "x", platforms: ["x"], brand: { name: "a", about: "b" } })).rejects.toThrow(/declined/);
  });
});
