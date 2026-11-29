import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  buildRenderPlan,
  clipStarts,
  InvalidProjectError,
  layoutText,
  probe,
  renderProject,
  timelineDuration,
  validateProject,
  type Assets,
  type EditProject,
} from "./index.js";

const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";
const hasFfmpeg = (() => {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
    return existsSync(FONT);
  } catch {
    return false;
  }
})();

const assets: Assets = {
  a: { kind: "video", path: "/media/a.mp4", durationSeconds: 10, hasAudio: true },
  b: { kind: "video", path: "/media/b.mp4", durationSeconds: 4, hasAudio: false },
  song: { kind: "audio", path: "/media/song.m4a", durationSeconds: 120, hasAudio: true },
};

const base = (over: Partial<EditProject> = {}): EditProject => ({
  version: 1,
  aspect: "9:16",
  look: "none",
  clips: [
    { id: "c1", assetId: "a", in: 1, out: 5, speed: 1 },
    { id: "c2", assetId: "b", in: 0, out: 4, speed: 2, fadeIn: true },
  ],
  texts: [],
  captions: [],
  audio: { originalVolume: 1 },
  ...over,
});

describe("timeline", () => {
  it("accounts for trims and speed", () => {
    expect(timelineDuration(base())).toBe(6); // 4s + 4s at 2x
    expect(clipStarts(base())).toEqual([0, 4]);
  });
});

describe("validateProject", () => {
  it("accepts a good project", () => {
    expect(validateProject(base(), assets)).toEqual([]);
  });

  it("rejects 60 seconds or more", () => {
    const long = base({ clips: [{ id: "c1", assetId: "a", in: 0, out: 10, speed: 0.5 }, { id: "c2", assetId: "song", in: 0, out: 40, speed: 1 }] });
    const codes = validateProject(long, assets).map((i) => i.code);
    expect(codes).toContain("TOO_LONG");
    expect(codes).toContain("WRONG_ASSET_KIND");
  });

  it.each([
    ["trim past the end", { clips: [{ id: "c1", assetId: "a", in: 2, out: 11, speed: 1 }] }, "BAD_TRIM"],
    ["reversed trim", { clips: [{ id: "c1", assetId: "a", in: 5, out: 2, speed: 1 }] }, "BAD_TRIM"],
    ["tiny clip", { clips: [{ id: "c1", assetId: "a", in: 1, out: 1.2, speed: 1 }] }, "CLIP_TOO_SHORT"],
    ["speed too high", { clips: [{ id: "c1", assetId: "a", in: 0, out: 5, speed: 4 }] }, "BAD_SPEED"],
    ["missing video", { clips: [{ id: "c1", assetId: "nope", in: 0, out: 5, speed: 1 }] }, "UNKNOWN_ASSET"],
    ["no clips", { clips: [] }, "NO_CLIPS"],
    ["text after the end", { texts: [{ id: "t1", text: "Hi", start: 5, end: 9, position: "top", style: "plain", color: "#FFFFFF" }] }, "TEXT_OUT_OF_RANGE"],
    ["bad colour", { texts: [{ id: "t1", text: "Hi", start: 0, end: 2, position: "top", style: "plain", color: "red" }] }, "BAD_COLOR"],
    ["music without sound", { audio: { originalVolume: 1, music: { assetId: "b", volume: 0.5 } } }, "WRONG_ASSET_KIND"],
  ] as const)("flags %s", (_label, over, code) => {
    expect(validateProject(base(over as Partial<EditProject>), assets).map((i) => i.code)).toContain(code);
  });
});

describe("buildRenderPlan", () => {
  const opts = { outputPath: "/out/final.mp4", workDir: "/work", fontFile: FONT };

  it("never puts user text into the filter graph", () => {
    const tricky = "50% off: it's live; [now], \\o/ = yes";
    const plan = buildRenderPlan(
      base({ texts: [{ id: "t1", text: tricky, start: 0, end: 3, position: "center", style: "box", color: "#00C2A8" }] }),
      assets,
      opts,
    );
    const graph = plan.args[plan.args.indexOf("-filter_complex") + 1]!;
    expect(graph).not.toContain("50%");
    expect(graph).toContain("textfile=/work/text-0.txt");
    expect(graph).toContain("expansion=none");
    expect(plan.textFiles[0]!.content.replace(/\n/g, " ")).toBe(tricky);
  });

  it("wraps long text so every line fits the frame", () => {
    const { content, fontSize } = layoutText("Registration opens Monday for our youth agribusiness forum", 1080, 86);
    const lines = content.split("\n");
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.length).toBeLessThanOrEqual(3);
    for (const l of lines) expect(l.length * fontSize * 0.62).toBeLessThanOrEqual(1080 * 0.88);
  });

  it("caps output under 60s and refuses invalid projects", () => {
    const plan = buildRenderPlan(base(), assets, opts);
    expect(plan.args[plan.args.indexOf("-t") + 1]).toBe("6.000");
    expect(() => buildRenderPlan(base({ clips: [] }), assets, opts)).toThrow(InvalidProjectError);
  });

  it("refuses paths that could break out of the filter graph", () => {
    const bad: Assets = { ...assets, a: { ...assets.a!, path: "/media/x,drawtext=y.mp4" } };
    expect(() => buildRenderPlan(base(), bad, opts)).toThrow(/Unsafe path/);
  });
});

describe.skipIf(!hasFfmpeg)("renderProject (real FFmpeg)", () => {
  let dir: string;
  const real: Assets = {};

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "triceps-video-test-"));
    const ff = (...a: string[]) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...a]);
    // Landscape clip with sound, portrait clip without, and a music track.
    ff("-f", "lavfi", "-i", "testsrc=size=1280x720:rate=30:duration=5", "-f", "lavfi", "-i", "sine=frequency=440:duration=5",
      "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", join(dir, "land.mp4"));
    ff("-f", "lavfi", "-i", "testsrc2=size=720x1280:rate=30:duration=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", join(dir, "port.mp4"));
    ff("-f", "lavfi", "-i", "sine=frequency=220:duration=30", "-c:a", "aac", join(dir, "music.m4a"));
    for (const [id, file, kind] of [["land", "land.mp4", "video"], ["port", "port.mp4", "video"], ["music", "music.m4a", "audio"]] as const) {
      const p = await probe(join(dir, file));
      real[id] = { kind, path: join(dir, file), durationSeconds: p.durationSeconds, hasAudio: p.hasAudio };
    }
  }, 60_000);

  afterAll(() => rm(dir, { recursive: true, force: true }));

  it("trims, speeds up, adds text, captions and music, and outputs 1080x1920", async () => {
    const project: EditProject = {
      version: 1,
      aspect: "9:16",
      look: "warm",
      clips: [
        { id: "c1", assetId: "land", in: 0.5, out: 3.5, speed: 1 },
        { id: "c2", assetId: "port", in: 0, out: 3, speed: 1.5, fadeIn: true },
      ],
      texts: [{ id: "t1", text: "50% of farms: it's time", start: 0, end: 2.5, position: "top", style: "box", color: "#FFFFFF" }],
      captions: [{ start: 3, end: 5, text: "Register on Monday" }],
      audio: { originalVolume: 0.8, music: { assetId: "music", volume: 0.3 } },
    };
    const out = join(dir, "final.mp4");
    const result = await renderProject(project, real, { outputPath: out, fontFile: FONT });
    expect(result).toMatchObject({ width: 1080, height: 1920, hasAudio: true, hasVideo: true });
    expect(result.durationSeconds).toBeGreaterThan(4.8); // 3s + 2s
    expect(result.durationSeconds).toBeLessThan(5.3);
  }, 120_000);
});
