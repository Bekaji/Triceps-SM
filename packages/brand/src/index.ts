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

/** The Triceps mark: three nested arcs, one per head. Returns an SVG string. */
export function tricepsMark(size = 48): string {
  const arcs = [colors.analyse, colors.create, colors.publish]
    .map((c, i) => {
      const r = 20 - i * 6;
      return `<path d="M ${24 - r} 30 A ${r} ${r} 0 0 1 ${24 + r} 30" fill="none" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48" role="img" aria-label="Triceps">${arcs}</svg>`;
}
