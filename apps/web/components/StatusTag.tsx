import type { Post } from "@/lib/types";

const STATUS: Record<Post["status"], { label: string; bg: string; fg: string }> = {
  scheduled: { label: "Scheduled", bg: "var(--publish-soft)", fg: "var(--publish-text)" },
  publishing: { label: "Publishing", bg: "var(--analyse-soft)", fg: "var(--analyse-text)" },
  published: { label: "Published", bg: "var(--ok-soft)", fg: "var(--ok)" },
  failed: { label: "Needs attention", bg: "var(--bad-soft)", fg: "var(--bad)" },
  cancelled: { label: "Cancelled", bg: "#eef0f5", fg: "var(--muted)" },
};

export function StatusTag({ status }: { status: Post["status"] }) {
  const s = STATUS[status];
  return <span className="tag" style={{ background: s.bg, color: s.fg }}>{s.label}</span>;
}
