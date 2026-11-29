"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { call } from "@/lib/client";
import type { Me } from "@/lib/server";

export function BrandForm({ brand }: { brand: Me["brand"] }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const f = new FormData(e.currentTarget);
    const examples = String(f.get("examplePosts") ?? "").split(/\n-{3,}\n/).map((s) => s.trim()).filter(Boolean);
    try {
      await call("brand", {
        method: "PUT",
        body: {
          name: f.get("name"),
          about: f.get("about"),
          audience: f.get("audience") || undefined,
          voice: f.get("voice") || undefined,
          examplePosts: examples.slice(0, 10),
        },
      });
      setMsg({ ok: true, text: "Saved. Triceps will write in this voice." });
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="card stack" style={{ flex: "2 1 420px" }} aria-labelledby="brand-h">
      <h2 id="brand-h" style={{ fontSize: 18 }}>Brand profile</h2>
      <label className="field">Brand or organisation name
        <input className="input" name="name" required maxLength={120} defaultValue={brand?.name} />
      </label>
      <label className="field">What you do
        <textarea className="input" name="about" rows={3} required maxLength={2000} defaultValue={brand?.about}
          placeholder="We connect smallholder farmers to finance, markets and climate-smart tools." />
      </label>
      <label className="field">Who you're talking to
        <input className="input" name="audience" maxLength={1000} defaultValue={brand?.audience} placeholder="Agribusiness leaders, development partners, young farmers" />
      </label>
      <label className="field">Your voice
        <input className="input" name="voice" maxLength={1000} defaultValue={brand?.voice} placeholder="Confident, warm, evidence-led. No jargon." />
      </label>
      <label className="field">Your best past posts (optional)
        <textarea className="input" name="examplePosts" rows={5} defaultValue={brand?.examplePosts?.join("\n---\n")}
          placeholder={"Paste up to 10 posts. Put a line with --- between them."} />
      </label>
      {msg && <p role="status" className={`notice ${msg.ok ? "notice-ok" : "notice-bad"}`} style={{ margin: 0 }}>{msg.text}</p>}
      <div><button className="btn btn-dark" disabled={busy}>{busy ? "Saving…" : "Save brand profile"}</button></div>
    </form>
  );
}
