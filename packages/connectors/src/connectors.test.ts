import { describe, expect, it } from "vitest";
import { metaConnector, tiktokConnector, validatePost, xConnector } from "./index.js";

describe("validatePost", () => {
  it("enforces X's 280 character limit", () => {
    const issues = validatePost({ text: "a".repeat(281), media: [] }, "x");
    expect(issues.map((i) => i.code)).toEqual(["TEXT_TOO_LONG"]);
  });

  it("counts emoji as single characters", () => {
    expect(validatePost({ text: "🌱".repeat(280), media: [] }, "x")).toEqual([]);
  });

  it("requires media on Instagram and TikTok", () => {
    expect(validatePost({ text: "hi", media: [] }, "instagram")[0]?.code).toBe("MEDIA_REQUIRED");
    expect(validatePost({ text: "hi", media: [] }, "tiktok")[0]?.code).toBe("MEDIA_REQUIRED");
  });

  it("caps video at 60 seconds and requires a duration", () => {
    const long = validatePost({ text: "", media: [{ kind: "video", url: "v", durationSeconds: 61 }] }, "tiktok");
    const unknown = validatePost({ text: "", media: [{ kind: "video", url: "v" }] }, "tiktok");
    expect(long[0]?.code).toBe("VIDEO_TOO_LONG");
    expect(unknown[0]?.code).toBe("VIDEO_TOO_LONG");
    expect(validatePost({ text: "", media: [{ kind: "video", url: "v", durationSeconds: 59 }] }, "tiktok")).toEqual([]);
  });
});

describe("OAuth URLs", () => {
  const args = { state: "s1", redirectUri: "https://app.triceps.local/cb", codeChallenge: "abc" };
  it("builds provider authorize URLs", () => {
    expect(metaConnector({ clientId: "m" }).authorizeUrl(args)).toContain("facebook.com");
    const x = new URL(xConnector({ clientId: "x" }).authorizeUrl(args));
    expect(x.searchParams.get("code_challenge_method")).toBe("S256");
    expect(new URL(tiktokConnector({ clientId: "t" }).authorizeUrl(args)).searchParams.get("client_key")).toBe("t");
  });
});
