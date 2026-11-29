"use client";

import Link from "next/link";
import { useState } from "react";
import { call } from "@/lib/client";
import { compact, pct } from "@/lib/format";
import type { Insights } from "@/lib/types";
import { platformLabel } from "./PlatformBadge";

export function AnalyticsView({ hasAccounts, hasBrand }: { hasAccounts: boolean; hasBrand: boolean }) {
  const [days, setDays] = useState(14);
  const [explain, setExplain] = useState(false);
  const [data, setData] = useState<{ insights: Insights; narrative?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setData(await call("analyze", { body: { days, explain } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (!hasAccounts) {
    return <p className="notice notice-info" style={{ margin: 0 }}>Connect an account to analyse it. <Link href="/settings">Connect accounts</Link></p>;
  }

  const ins = data?.insights;
  const top = Math.max(0.0001, ...(ins?.byPlatform.map((p) => p.engagementRate) ?? [0]));
  // Metrics come in UTC; show them in the viewer's own time.
  const shift = Math.round(-new Date().getTimezoneOffset() / 60);
  const local = (utcHour: number) => (((utcHour + shift) % 24) + 24) % 24;
  const hours = ins ? Array.from({ length: 24 }, (_, h) => ins.bestHoursUtc.find((b) => local(b.hour) === h)) : [];
  const bestRate = Math.max(0.0001, ...(ins?.bestHoursUtc.map((b) => b.engagementRate) ?? [0]));
  const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="card row" style={{ alignItems: "flex-end" }}>
        <label className="field" style={{ flex: "0 1 200px" }}>Period
          <select className="input" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </label>
        <label className="row small" style={{ minHeight: 44, gap: 8 }} title={hasBrand ? undefined : "Needs a brand profile"}>
          <input type="checkbox" checked={explain} disabled={!hasBrand} onChange={(e) => setExplain(e.target.checked)} />
          Ask Triceps to explain the results
        </label>
        <button className="btn btn-analyse" onClick={run} disabled={busy}>{busy ? "Analysing…" : "Run analysis"}</button>
      </div>
      {error && <p className="notice notice-bad" role="alert" style={{ margin: 0 }}>{error}</p>}
      {!ins && !error && <p className="muted small" style={{ margin: 0 }}>Triceps only reads your data when you run an analysis.</p>}

      {ins && (
        <>
          {ins.lowSample && <p className="notice notice-info" style={{ margin: 0 }}>Fewer than 5 posts in this period, so treat these results with care.</p>}
          <section aria-label="Totals" className="grid-auto" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
            {[["Posts", String(ins.totals.posts)], ["Impressions", compact(ins.totals.impressions)], ["Engagements", compact(ins.totals.engagements)], ["Engagement rate", pct(ins.totals.engagementRate)]].map(([k, v], i) => (
              <div key={k} className={`card ${i === 3 ? "card-analyse" : ""}`} style={{ padding: 16 }}>
                <div className="tiny muted">{k}</div>
                <div style={{ fontSize: 28, fontWeight: 600 }}>{v}</div>
              </div>
            ))}
          </section>

          <div className="row" style={{ alignItems: "stretch", gap: 20 }}>
            <section className="card stack" style={{ flex: "1 1 360px" }} aria-labelledby="bp-h">
              <h2 id="bp-h" style={{ fontSize: 18 }}>Engagement rate by platform</h2>
              <div style={{ display: "grid", gridTemplateColumns: "90px 1fr 56px", gap: 10, alignItems: "center", fontSize: 14 }}>
                {ins.byPlatform.map((p) => (
                  <div key={p.platform} style={{ display: "contents" }}>
                    <span>{platformLabel(p.platform)}</span>
                    <div style={{ height: 14, background: "#ecebf3", borderRadius: 7 }}>
                      <div style={{ width: `${(p.engagementRate / top) * 100}%`, height: 14, background: "var(--analyse)", borderRadius: 7 }} />
                    </div>
                    <span style={{ textAlign: "right" }}>{pct(p.engagementRate)}</span>
                  </div>
                ))}
              </div>
              <p className="tiny muted" style={{ margin: 0 }}>Rates, not raw counts, so small and large accounts compare fairly.</p>
            </section>

            <section className="card stack" style={{ flex: "1 1 360px" }} aria-labelledby="bh-h">
              <h2 id="bh-h" style={{ fontSize: 18 }}>Best hours to post (your time)</h2>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(24, minmax(0, 1fr))", gap: 2 }}>
                {hours.map((h, i) => (
                  <div key={i} title={h ? `${hh(i)} · ${pct(h.engagementRate)} · ${h.posts} posts` : `${hh(i)} · no posts`}
                    style={{ height: 40, borderRadius: 3, background: h ? `color-mix(in srgb, var(--analyse) ${Math.round(25 + (h.engagementRate / bestRate) * 75)}%, white)` : "#ecebf3" }} />
                ))}
              </div>
              <div className="tiny muted" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))" }}>
                <span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span>
              </div>
              {ins.bestHoursUtc[0] && (
                <p className="small" style={{ margin: 0 }}><strong>{hh(local(ins.bestHoursUtc[0].hour))}</strong> is your strongest hour so far.</p>
              )}
            </section>
          </div>

          {data?.narrative && (
            <section className="card stack" style={{ background: "var(--ink)", color: "var(--paper)", borderColor: "var(--ink)" }} aria-labelledby="ex-h">
              <h2 id="ex-h" style={{ fontSize: 18 }}>Triceps explains</h2>
              <p style={{ margin: 0, lineHeight: 1.6, whiteSpace: "pre-line", color: "#e4e6ef" }}>{data.narrative}</p>
              <p className="tiny" style={{ margin: 0, color: "#b9bdd0" }}>Every number is computed from your connected accounts. Triceps only explains it.</p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
