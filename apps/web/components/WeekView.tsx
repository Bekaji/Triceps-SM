"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { Post } from "@/lib/types";
import { PlatformBadge, platformLabel } from "./PlatformBadge";
import { StatusTag } from "./StatusTag";

const COLORS: Record<Post["status"], { bg: string; border: string }> = {
  scheduled: { bg: "var(--publish-soft)", border: "1px solid var(--publish)" },
  publishing: { bg: "var(--analyse-soft)", border: "1px solid var(--analyse)" },
  published: { bg: "var(--ok-soft)", border: "1px solid var(--ok)" },
  failed: { bg: "var(--bad-soft)", border: "2px dashed var(--bad)" },
  cancelled: { bg: "#f3f2f7", border: "1px solid var(--line)" },
};

export function WeekView({ start, posts }: { start: string; posts: Post[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Post | null>(posts.find((p) => p.status === "failed") ?? null);
  const [busy, setBusy] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => new Date(new Date(start).getTime() + i * 86_400_000));
  const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

  async function cancel(p: Post) {
    setBusy(true);
    await call(`posts/${p.id}`, { method: "DELETE" }).catch(() => {});
    setSelected(null);
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
      <div style={{ flex: "3 1 520px", overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(110px, 1fr))", gap: 8, minWidth: 780 }}>
          {days.map((day) => {
            const items = posts.filter((p) => sameDay(new Date(p.publishAt), day));
            const today = sameDay(day, new Date());
            return (
              <div key={day.toISOString()} className="card" style={{ padding: 10, minHeight: 280, display: "flex", flexDirection: "column", gap: 8,
                borderColor: today ? "var(--ink)" : undefined }}>
                <strong className="tiny">{day.toLocaleDateString("en-GB", { weekday: "short", day: "numeric" })}{today ? " · Today" : ""}</strong>
                {items.map((p) => (
                  <button key={p.id} type="button" onClick={() => setSelected(p)} aria-pressed={selected?.id === p.id}
                    style={{ textAlign: "left", font: "inherit", fontSize: 12, lineHeight: 1.4, padding: 8, borderRadius: 8, cursor: "pointer",
                      background: COLORS[p.status].bg, border: COLORS[p.status].border, color: "var(--ink)",
                      textDecoration: p.status === "cancelled" ? "line-through" : undefined }}>
                    <b>{new Date(p.publishAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · {platformLabel(p.platform)}</b>
                    <br />
                    <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{p.text || "(media only)"}</span>
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      </div>

      <aside className="card stack" aria-live="polite" style={{ flex: "1 1 280px" }}>
        {!selected ? (
          <p className="muted small" style={{ margin: 0 }}>Select a post to see its details.</p>
        ) : (
          <>
            <div className="row" style={{ gap: 10 }}>
              <PlatformBadge platform={selected.platform} />
              <h2 style={{ fontSize: 18 }}>{new Date(selected.publishAt).toLocaleString("en-GB", { weekday: "short", hour: "2-digit", minute: "2-digit" })}</h2>
            </div>
            <StatusTag status={selected.status} />
            {selected.error && <p className="notice notice-bad" style={{ margin: 0 }}>{selected.error}</p>}
            <p className="small" style={{ margin: 0, whiteSpace: "pre-line", lineHeight: 1.5 }}>{selected.text}</p>
            {selected.url && <a href={selected.url} target="_blank" rel="noreferrer" className="small">View on {platformLabel(selected.platform)}</a>}
            {selected.status === "scheduled" && (
              <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => cancel(selected)}>{busy ? "Cancelling…" : "Cancel post"}</button>
            )}
            <p className="tiny muted" style={{ margin: 0 }}>
              Failed posts are retried 3 times. A post interrupted halfway is marked as needing attention instead of retried, so it never appears twice.
            </p>
          </>
        )}
      </aside>
    </div>
  );
}
