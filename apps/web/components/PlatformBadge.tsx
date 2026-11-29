import type { Platform } from "@/lib/types";

const STYLE: Record<Platform, { short: string; bg: string; fg: string; label: string }> = {
  linkedin: { short: "in", bg: "#e8eef9", fg: "#1f4fa3", label: "LinkedIn" },
  x: { short: "X", bg: "#eeeef0", fg: "#0b0d1a", label: "X" },
  facebook: { short: "f", bg: "#e8eef9", fg: "#1f4fa3", label: "Facebook" },
  instagram: { short: "IG", bg: "#fdebf3", fg: "#a3245e", label: "Instagram" },
  tiktok: { short: "TT", bg: "#fff1eb", fg: "#b8431c", label: "TikTok" },
};

export const platformLabel = (p: Platform) => STYLE[p].label;

export function PlatformBadge({ platform, size = 32 }: { platform: Platform; size?: number }) {
  const s = STYLE[platform];
  return (
    <span
      title={s.label}
      aria-label={s.label}
      role="img"
      style={{ width: size, height: size, flex: "none", borderRadius: 8, background: s.bg, color: s.fg, display: "inline-flex",
        alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 700 }}
    >
      {s.short}
    </span>
  );
}
