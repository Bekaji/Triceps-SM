"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";
import type { SkillInfo } from "@/lib/types";
import { platformLabel } from "./PlatformBadge";

const TEMPLATE = `---
name: event-promoter
description: Promotes events with dates, places and a clear sign-up step
platforms: [linkedin, x, facebook]
modalities: [text]
triggers: [event, forum, register]
---
Always state the date, city and how to register.
Create urgency only with real limits (places, deadlines).
Never invent speakers or partners.`;

function SkillCard({ s, onRemove }: { s: SkillInfo; onRemove?: () => void }) {
  return (
    <div className="card stack" style={{ padding: 14, gap: 6, borderColor: onRemove ? "var(--create)" : undefined }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <strong>{s.name}</strong>
        <span className="tag" style={{ background: onRemove ? "var(--create-soft)" : "#f3f2f7", color: onRemove ? "#00665a" : "var(--muted)" }}>
          {onRemove ? "Yours" : "Built-in"}
        </span>
      </div>
      <span className="small" style={{ color: "var(--text-2)" }}>{s.description}</span>
      <span className="tiny muted">
        {s.platforms.length ? s.platforms.map(platformLabel).join(", ") : "All platforms"}
        {s.triggers.length ? ` · triggers: ${s.triggers.join(", ")}` : ""}
      </span>
      {onRemove && <div><button className="btn btn-ghost btn-sm" onClick={onRemove}>Remove</button></div>}
    </div>
  );
}

export function SkillsManager({ skills }: { skills: SkillInfo[] }) {
  const router = useRouter();
  const [markdown, setMarkdown] = useState(TEMPLATE);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = skills.filter((s) => s.source === "user");
  const builtin = skills.filter((s) => s.source === "builtin");

  async function install() {
    setBusy(true);
    setMsg(null);
    try {
      const out = await call<{ name: string }>("skills", { body: { markdown } });
      setMsg({ ok: true, text: `Installed "${out.name}". Triceps will use it when a brief matches.` });
      router.refresh();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function remove(name: string) {
    await call(`skills/${name}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
      <div className="stack" style={{ flex: "3 1 440px", gap: 20 }}>
        <section className="stack" style={{ gap: 10 }} aria-labelledby="mine-h">
          <h2 id="mine-h" style={{ fontSize: 18 }}>My skills</h2>
          {mine.length === 0 ? <p className="muted small" style={{ margin: 0 }}>You haven't added any skills yet.</p>
            : mine.map((s) => <SkillCard key={s.name} s={s} onRemove={() => remove(s.name)} />)}
        </section>
        <section className="stack" style={{ gap: 10 }} aria-labelledby="builtin-h">
          <h2 id="builtin-h" style={{ fontSize: 18 }}>Built-in</h2>
          <div className="grid-auto" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 10 }}>
            {builtin.map((s) => <SkillCard key={s.name} s={s} />)}
          </div>
        </section>
      </div>

      <section className="card stack" aria-labelledby="add-h" style={{ flex: "2 1 340px", background: "var(--ink)", color: "var(--paper)", borderColor: "var(--ink)" }}>
        <h2 id="add-h" style={{ fontSize: 18 }}>Add a skill</h2>
        <label className="field" style={{ color: "#c9ccda" }}>Write or paste a SKILL.md
          <textarea className="input" rows={14} value={markdown} onChange={(e) => setMarkdown(e.target.value)} spellCheck={false}
            style={{ fontFamily: "ui-monospace, monospace", fontSize: 13, background: "#151829", color: "#e4e6ef", borderColor: "#2e3350" }} />
        </label>
        {msg && <p role="status" className={`notice ${msg.ok ? "notice-ok" : "notice-bad"}`} style={{ margin: 0 }}>{msg.text}</p>}
        <button className="btn" style={{ background: "var(--create)", color: "var(--ink)" }} disabled={busy} onClick={install}>
          {busy ? "Installing…" : "Install skill"}
        </button>
        <p className="tiny" style={{ margin: 0, lineHeight: 1.6, color: "#b9bdd0" }}>
          Triceps picks up to four skills per post: ones you attach first, then matching trigger words, platform and content type.
          Your skills are private to you and can't replace a built-in skill.
        </p>
      </section>
    </div>
  );
}
