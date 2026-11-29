/**
 * Triceps brand system.
 *
 * The signature: three heads, one voice. Every Triceps surface is built
 * around the three-head engine — ANALYSE, CREATE, PUBLISH — and the
 * three-arc mark that represents it.
 */

export const BRAND = {
  name: "Triceps Social",
  company: "Triceps",
  tagline: "Three heads. One voice.",
  heads: [
    { id: "analyse", label: "Analyse", blurb: "Read your audience like a strategist." },
    { id: "create", label: "Create", blurb: "Text, images, voice and video in your own style." },
    { id: "publish", label: "Publish", blurb: "Schedule once, land everywhere at the right time." },
  ],
} as const;

export type HeadId = (typeof BRAND.heads)[number]["id"];

/** Colour tokens. Each head owns one signature colour. */
export const colors = {
  ink: "#0B0D1A", // Triceps midnight — primary background in dark mode
  paper: "#F6F5F2",
  analyse: "#5B4CFF", // Indigo
  create: "#00C2A8", // Teal
  publish: "#FF6B3D", // Ember
  muted: "#6B7088",
  line: "#E3E2EC",
} as const;

export const headColor: Record<HeadId, string> = {
  analyse: colors.analyse,
  create: colors.create,
  publish: colors.publish,
};

export const typography = {
  display: "'Space Grotesk', system-ui, sans-serif",
  body: "'Inter', system-ui, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, monospace",
} as const;

/** Indigo is lightened on dark backgrounds so it keeps its contrast. */
export const analyseOnDark = "#8A7CFF";

/**
 * Arc radii of the mark, outer to inner. The mark belongs to Triceps, the
 * company: three concepts raised by one driver, technology (the shared base
 * the arcs rise from). In Triceps Social the three colours also mark the
 * app's three heads, so each arc is keyed by the head that uses its colour.
 */
export const MARK_ARCS = [
  { head: "analyse", r: 20 },
  { head: "create", r: 13 },
  { head: "publish", r: 6 },
] as const;

/**
 * The Triceps company mark ("Three Arcs"): three concepts raised by one
 * driver, technology. Returns an SVG string. Final files: packages/brand/assets.
 */
export function tricepsMark(opts: { height?: number; onDark?: boolean; mono?: string } = {}): string {
  const height = opts.height ?? 28;
  const color = (head: HeadId) => opts.mono ?? (head === "analyse" && opts.onDark ? analyseOnDark : headColor[head]);
  const arcs = MARK_ARCS.map(
    ({ head, r }) => `<path d="M ${24 - r} 34 A ${r} ${r} 0 0 1 ${24 + r} 34" stroke="${color(head)}"/>`,
  ).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" height="${height}" width="${Math.round((height * 48) / 28)}" viewBox="0 10 48 28" role="img" aria-label="Triceps">` +
    `<g fill="none" stroke-width="4.5" stroke-linecap="round">${arcs}</g></svg>`
  );
}
