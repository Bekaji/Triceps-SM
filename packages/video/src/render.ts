import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  FADE_SECONDS,
  MAX_SECONDS,
  OUTPUT_SIZE,
  clipDuration,
  timelineDuration,
  validateProject,
  type Assets,
  type EditProject,
  type Look,
  type ProjectIssue,
} from "./project.js";

export class InvalidProjectError extends Error {
  constructor(readonly issues: ProjectIssue[]) {
    super(`Project cannot be rendered: ${issues.map((i) => i.code).join(", ")}`);
  }
}

export interface RenderPlan {
  args: string[];
  /** Text files drawtext reads, so user text never goes into the filter graph itself. */
  textFiles: { path: string; content: string }[];
  durationSeconds: number;
}

const LOOKS: Record<Look, string | null> = {
  none: null,
  warm: "colorbalance=rs=0.08:gs=0.02:bs=-0.08",
  cool: "colorbalance=rs=-0.06:bs=0.08",
  mono: "hue=s=0",
  vivid: "eq=saturation=1.35:contrast=1.05",
};

/** Paths go inside a filter graph, so refuse characters that have meaning there. */
function safePath(p: string): string {
  if (!p.startsWith("/") || /[':\\,;[\]=\n]/.test(p)) throw new Error(`Unsafe path for render: ${p}`);
  return p;
}

const n = (x: number) => x.toFixed(3);

// Average glyph width of the bold sans font, as a share of the font size.
const GLYPH_WIDTH = 0.62;
const MAX_LINES = 3;

/**
 * Wrap text to the frame and pick a font size so the longest line fits inside
 * 88% of the width. Video text has no automatic wrapping, so this is done here.
 */
export function layoutText(text: string, frameWidth: number, baseSize: number): { content: string; fontSize: number } {
  const usable = frameWidth * 0.88;
  const perLine = Math.max(8, Math.floor(usable / (baseSize * GLYPH_WIDTH)));
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (last !== undefined && [...`${last} ${word}`].length <= perLine) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  // Too many lines: merge the extra ones back and let the size shrink instead.
  while (lines.length > MAX_LINES) {
    const tail = lines.pop()!;
    lines[lines.length - 1] += ` ${tail}`;
  }
  const longest = Math.max(...lines.map((l) => [...l].length));
  const fontSize = Math.max(24, Math.min(baseSize, Math.floor(usable / (longest * GLYPH_WIDTH))));
  return { content: lines.join("\n"), fontSize };
}

/**
 * Turn an edit project into FFmpeg arguments. The arguments are passed straight
 * to the process (no shell), and user text is written to files, never inlined.
 */
export function buildRenderPlan(
  project: EditProject,
  assets: Assets,
  opts: { outputPath: string; workDir: string; fontFile: string },
): RenderPlan {
  const issues = validateProject(project, assets);
  if (issues.length) throw new InvalidProjectError(issues);

  const { w, h } = OUTPUT_SIZE[project.aspect];
  const duration = timelineDuration(project);
  const font = safePath(opts.fontFile);
  const args: string[] = ["-hide_banner", "-y", "-nostdin"];
  const graph: string[] = [];
  const textFiles: RenderPlan["textFiles"] = [];
  let input = 0;

  // One input per clip, so each can be trimmed on its own.
  const pairs: string[] = [];
  project.clips.forEach((clip, i) => {
    const asset = assets[clip.assetId]!;
    args.push("-i", safePath(asset.path));
    const idx = input++;
    const d = clipDuration(clip);
    const fade = clip.fadeIn ? `,fade=t=in:st=0:d=${FADE_SECONDS}` : "";
    graph.push(
      `[${idx}:v]trim=start=${n(clip.in)}:end=${n(clip.out)},setpts=(PTS-STARTPTS)/${clip.speed},` +
        `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},fps=30,setsar=1,format=yuv420p${fade}[v${i}]`,
    );
    const afade = clip.fadeIn ? `,afade=t=in:st=0:d=${FADE_SECONDS}` : "";
    if (asset.hasAudio && project.audio.originalVolume > 0) {
      graph.push(
        `[${idx}:a]atrim=start=${n(clip.in)}:end=${n(clip.out)},asetpts=PTS-STARTPTS,atempo=${clip.speed},` +
          `aresample=48000,aformat=channel_layouts=stereo,volume=${project.audio.originalVolume}${afade}[a${i}]`,
      );
    } else {
      // Silent clips still need an audio stream so concat lines up.
      graph.push(`anullsrc=r=48000:cl=stereo,atrim=duration=${n(d)}[a${i}]`);
    }
    pairs.push(`[v${i}][a${i}]`);
  });
  graph.push(`${pairs.join("")}concat=n=${project.clips.length}:v=1:a=1[vcat][acat]`);

  // Look, then text overlays and captions.
  let v = "vcat";
  const look = LOOKS[project.look];
  if (look) {
    graph.push(`[${v}]${look}[vlook]`);
    v = "vlook";
  }
  const size = Math.round(h * 0.045);
  const overlays = [
    ...project.texts.map((t) => ({ ...t, caption: false })),
    ...project.captions.map((c, i) => ({
      ...c, id: `caption-${i}`, position: "bottom" as const, style: "box" as const, color: "#FFFFFF", caption: true,
    })),
  ];
  overlays.forEach((t, i) => {
    const file = join(opts.workDir, `text-${i}.txt`);
    const layout = layoutText(t.text, w, t.caption ? Math.round(size * 0.8) : size);
    textFiles.push({ path: file, content: layout.content });
    const y =
      t.position === "top" ? `${Math.round(h * 0.12)}` : t.position === "center" ? "(h-text_h)/2" : `h-text_h-${Math.round(h * (t.caption ? 0.12 : 0.2))}`;
    const box = t.style === "box" ? `:box=1:boxcolor=black@0.55:boxborderw=${Math.round(layout.fontSize * 0.4)}` : ":borderw=3:bordercolor=black@0.6";
    const out = `vt${i}`;
    graph.push(
      `[${v}]drawtext=fontfile=${font}:textfile=${safePath(file)}:expansion=none:fontsize=${layout.fontSize}:line_spacing=${Math.round(layout.fontSize * 0.25)}:text_align=C` +
        `:fontcolor=0x${t.color.slice(1)}:x=(w-text_w)/2:y=${y}${box}:enable='between(t,${n(t.start)},${n(t.end)})'[${out}]`,
    );
    v = out;
  });

  // Audio: the clips' sound plus optional music and voice-over.
  const mix = ["[acat]"];
  for (const key of ["music", "voiceover"] as const) {
    const track = project.audio[key];
    if (!track) continue;
    const asset = assets[track.assetId]!;
    args.push("-i", safePath(asset.path));
    const idx = input++;
    graph.push(
      `[${idx}:a]atrim=start=${n(track.offset ?? 0)},asetpts=PTS-STARTPTS,aresample=48000,` +
        `aformat=channel_layouts=stereo,volume=${track.volume}[${key}]`,
    );
    mix.push(`[${key}]`);
  }
  graph.push(
    mix.length > 1
      ? `${mix.join("")}amix=inputs=${mix.length}:duration=first:normalize=0,alimiter=limit=0.95[aout]`
      : `[acat]alimiter=limit=0.95[aout]`,
  );

  args.push(
    "-filter_complex", graph.join(";"),
    "-map", `[${v}]`, "-map", "[aout]",
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k",
    "-movflags", "+faststart",
    // Hard stop just under the limit, whatever the filters do.
    "-t", n(Math.min(duration, MAX_SECONDS - 0.05)),
    opts.outputPath,
  );
  return { args, textFiles, durationSeconds: duration };
}

function run(cmd: string, args: string[], timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (err = (err + d).slice(-4000)));
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs);
    child.on("error", reject);
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolve(out);
      else reject(new Error(`${cmd} exited with ${code}: ${err.trim().split("\n").slice(-3).join(" | ")}`));
    });
  });
}

export interface ProbeResult {
  durationSeconds: number;
  width?: number;
  height?: number;
  hasAudio: boolean;
  hasVideo: boolean;
}

export async function probe(path: string): Promise<ProbeResult> {
  const json = await run("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", path], 30_000);
  const data = JSON.parse(json) as { format: { duration?: string }; streams: { codec_type: string; width?: number; height?: number }[] };
  const video = data.streams.find((s) => s.codec_type === "video");
  return {
    durationSeconds: Number(data.format.duration ?? 0),
    width: video?.width,
    height: video?.height,
    hasVideo: Boolean(video),
    hasAudio: data.streams.some((s) => s.codec_type === "audio"),
  };
}

/** Render a project to an MP4 and check the result. */
export async function renderProject(
  project: EditProject,
  assets: Assets,
  opts: { outputPath: string; fontFile: string; timeoutMs?: number },
): Promise<ProbeResult> {
  const workDir = await mkdtemp(join(tmpdir(), "triceps-render-"));
  try {
    const plan = buildRenderPlan(project, assets, { ...opts, workDir });
    for (const f of plan.textFiles) await writeFile(f.path, f.content, "utf8");
    await run("ffmpeg", plan.args, opts.timeoutMs ?? 5 * 60_000);
    const result = await probe(opts.outputPath);
    if (result.durationSeconds >= MAX_SECONDS) throw new Error("Render came out at 60s or longer");
    return result;
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
}
