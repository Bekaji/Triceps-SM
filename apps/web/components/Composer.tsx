"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { PLATFORM_RULES, validatePost } from "@triceps/connectors/src/rules";
import { ApiError, call } from "@/lib/client";
import { defaultPublishTime, toLocalInput, when } from "@/lib/format";
import { PLATFORMS, type Draft, type MediaAsset, type Platform, type Post, type SkillInfo } from "@/lib/types";
import { PlatformBadge, platformLabel } from "./PlatformBadge";

interface WorkingDraft {
  key: string;
  platform: Platform;
  text: string;
  media: MediaAsset[];
  suggestion?: string;
  publishAt: string;
  scheduled?: Post;
  error?: string;
  busy?: boolean;
}

let seq = 0;
const toWorking = (d: Draft): WorkingDraft => ({
  key: `d${++seq}`,
  platform: d.platform,
  text: d.hashtags.length ? `${d.text}\n\n${d.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ")}` : d.text,
  media: [],
  suggestion: d.videoScript ? `Video script:\n${d.videoScript}` : d.imagePrompt ? `Suggested image: ${d.imagePrompt}` : undefined,
  publishAt: toLocalInput(defaultPublishTime()),
});

export function Composer({ initialBrief, hasBrand, skills, connected }: {
  initialBrief: string;
  hasBrand: boolean;
  skills: SkillInfo[];
  connected: Platform[];
}) {
  const [brief, setBrief] = useState(initialBrief);
  const [platforms, setPlatforms] = useState<Platform[]>(connected.includes("linkedin") ? ["linkedin"] : connected.slice(0, 1));
  const [attached, setAttached] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<WorkingDraft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  // Skills Triceps would pick on its own for these platforms; the API makes the final choice.
  const suggested = useMemo(() => {
    const words = brief.toLowerCase();
    return skills
      .filter((s) => s.modalities.length === 0 || s.modalities.includes("text"))
      .filter((s) => s.platforms.length === 0 || s.platforms.some((p) => platforms.includes(p)))
      .filter((s) => s.platforms.length > 0 || s.triggers.some((t) => words.includes(t)) || s.name === "brand-voice")
      .map((s) => s.name);
  }, [skills, platforms, brief]);

  const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  const update = (key: string, patch: Partial<WorkingDraft>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const { drafts: out } = await call<{ drafts: Draft[] }>("drafts", { body: { brief, platforms, skills: attached } });
      setDrafts(out.map(toWorking));
    } catch (e) {
      const err = e as ApiError;
      setError({ code: err.code, message: err.message });
    } finally {
      setBusy(false);
    }
  }

  function writeMyself() {
    setError(null);
    setDrafts(platforms.map((p) => toWorking({ platform: p, text: brief, hashtags: [] })));
  }

  async function schedule(d: WorkingDraft) {
    update(d.key, { busy: true, error: undefined });
    try {
      const post = await call<Post>("posts", {
        body: { platform: d.platform, text: d.text, media: d.media, publishAt: new Date(d.publishAt).toISOString() },
      });
      update(d.key, { busy: false, scheduled: post });
    } catch (e) {
      update(d.key, { busy: false, error: (e as Error).message });
    }
  }

  return (
    <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
      <section className="card stack" aria-labelledby="brief-h" style={{ flex: "1 1 320px" }}>
        <h2 id="brief-h" style={{ fontSize: 18 }}>1. Brief</h2>
        {!hasBrand && (
          <p className="notice notice-info" style={{ margin: 0 }}>
            AI drafts need your brand profile. <Link href="/settings">Set it up</Link>, or write the post yourself.
          </p>
        )}
        <label className="field">What is the post about?
          <textarea className="input" rows={5} value={brief} onChange={(e) => setBrief(e.target.value)}
            placeholder="Registration opens Monday for our youth agribusiness forum in Abuja. 300 places." />
        </label>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="small" style={{ fontWeight: 500, marginBottom: 8 }}>Platforms</legend>
          {connected.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>No accounts connected. <Link href="/settings">Connect accounts</Link> to schedule posts.</p>
          ) : (
            <div className="row" style={{ gap: 8 }}>
              {PLATFORMS.filter((p) => connected.includes(p)).map((p) => (
                <label key={p} className="chip">
                  <input type="checkbox" checked={platforms.includes(p)} onChange={() => setPlatforms((ps) => toggle(ps, p))} />
                  {platformLabel(p)}
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="small" style={{ fontWeight: 500, marginBottom: 8 }}>Skills</legend>
          <div className="row" style={{ gap: 8 }}>
            {skills.filter((s) => s.modalities.length === 0 || s.modalities.includes("text")).map((s) => {
              const on = attached.includes(s.name);
              const auto = !on && suggested.includes(s.name);
              return (
                <button key={s.name} type="button" aria-pressed={on} title={s.description}
                  onClick={() => setAttached((a) => toggle(a, s.name))}
                  className="tag"
                  style={{ border: `1px solid ${on ? "var(--analyse)" : "transparent"}`, cursor: "pointer", minHeight: 32,
                    background: on || auto ? "var(--analyse-soft)" : "#f3f2f7", color: on || auto ? "#3d2fc2" : "var(--text-2)" }}>
                  {s.name}{auto ? " · auto" : on ? " · added" : ""}
                </button>
              );
            })}
          </div>
          <p className="tiny muted" style={{ margin: "8px 0 0" }}>"auto" skills are picked from your brief. Tap a skill to always include it.</p>
        </fieldset>

        {error && (
          <div className="notice notice-bad" role="alert">
            {error.message}
            {error.code === "brand_required" && <> <Link href="/settings">Set up your brand</Link>.</>}
          </div>
        )}
        <div className="row">
          <button className="btn btn-create" disabled={busy || brief.trim().length < 3 || platforms.length === 0} onClick={generate}>
            {busy ? "Writing…" : "Draft with Triceps"}
          </button>
          <button className="btn btn-ghost" disabled={busy || platforms.length === 0} onClick={writeMyself}>Write it myself</button>
        </div>
      </section>

      <section className="stack" aria-labelledby="drafts-h" style={{ flex: "2 1 440px" }}>
        <h2 id="drafts-h" style={{ fontSize: 18 }}>2. Review and schedule</h2>
        {drafts.length === 0 && <p className="muted small" style={{ margin: 0 }}>Drafts appear here, one per platform.</p>}
        {drafts.map((d) => {
          const issues = validatePost({ text: d.text, media: d.media }, d.platform);
          const count = [...d.text].length;
          const max = PLATFORM_RULES[d.platform].maxTextLength;
          return (
            <article key={d.key} className="card stack" style={{ gap: 10, borderColor: issues.length ? "#f3c7b8" : undefined }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div className="row" style={{ gap: 8 }}><PlatformBadge platform={d.platform} size={28} /><strong>{platformLabel(d.platform)}</strong></div>
                <span className="tiny" style={{ fontWeight: 600, color: issues.length ? "var(--bad)" : "var(--ok)" }}>
                  {issues.length ? issues[0]!.message : "Ready"} · {count.toLocaleString()} / {max.toLocaleString()}
                </span>
              </div>
              {d.scheduled ? (
                <p className="notice notice-ok" style={{ margin: 0 }}>
                  Scheduled for {when(d.scheduled.publishAt)}. <Link href="/calendar">See calendar</Link>
                </p>
              ) : (
                <>
                  <label className="field"><span className="sr-only" style={{ position: "absolute", left: -9999 }}>{platformLabel(d.platform)} text</span>
                    <textarea className="input" rows={6} value={d.text} onChange={(e) => update(d.key, { text: e.target.value })} />
                  </label>
                  {d.suggestion && <p className="tiny" style={{ margin: 0, padding: 10, background: "var(--paper)", borderRadius: 8, whiteSpace: "pre-line" }}>{d.suggestion}</p>}
                  {!PLATFORM_RULES[d.platform].textOnly && (
                    <label className="field">Image or video link
                      <input className="input" type="url" placeholder="https://…" value={d.media[0]?.url ?? ""}
                        onChange={(e) => update(d.key, { media: e.target.value ? [{ kind: /\.(mp4|mov|webm)$/i.test(e.target.value) ? "video" : "image", url: e.target.value, durationSeconds: /\.(mp4|mov|webm)$/i.test(e.target.value) ? 30 : undefined }] : [] })} />
                      <span className="tiny muted" style={{ fontWeight: 400 }}>Uploads and the video editor connect here in the next milestone.</span>
                    </label>
                  )}
                  <div className="row" style={{ alignItems: "flex-end" }}>
                    <label className="field" style={{ flex: "1 1 220px" }}>Publish at
                      <input className="input" type="datetime-local" value={d.publishAt} onChange={(e) => update(d.key, { publishAt: e.target.value })} />
                    </label>
                    <button className="btn btn-publish" disabled={issues.length > 0 || d.busy} onClick={() => schedule(d)}>
                      {d.busy ? "Scheduling…" : "Schedule"}
                    </button>
                  </div>
                  {d.error && <p className="notice notice-bad" role="alert" style={{ margin: 0 }}>{d.error}</p>}
                </>
              )}
            </article>
          );
        })}
      </section>
    </div>
  );
}
