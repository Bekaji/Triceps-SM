import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Mark } from "@/components/Mark";
import { SESSION_COOKIE } from "@/lib/server";

const heads = [
  { label: "Analyse", color: "var(--analyse-text)", border: "var(--analyse)", blurb: "Read your audience like a strategist. Insights only when you ask." },
  { label: "Create", color: "var(--create-text)", border: "var(--create)", blurb: "Text, images, voice and short videos under 60 seconds, in your own style." },
  { label: "Publish", color: "var(--publish-text)", border: "var(--publish)", blurb: "Schedule once. Land on Meta, X, LinkedIn and TikTok at the right time." },
];

export default async function Home() {
  if ((await cookies()).get(SESSION_COOKIE)) redirect("/dashboard");
  return (
    <main style={{ maxWidth: 1040, margin: "0 auto", padding: "56px 16px", display: "flex", flexDirection: "column", gap: 40 }}>
      <header className="row" style={{ justifyContent: "space-between" }}>
        <div className="row" style={{ gap: 10 }}>
          <Mark height={30} />
          <span style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: 20 }}>Triceps Social</span>
        </div>
        <div className="row">
          <Link className="btn btn-ghost" href="/login">Log in</Link>
          <Link className="btn btn-dark" href="/signup">Get started</Link>
        </div>
      </header>
      <section className="stack" style={{ gap: 18, maxWidth: 720 }}>
        <h1 style={{ fontSize: "clamp(2.4rem, 7vw, 4rem)", lineHeight: 1.05 }}>Three heads. One voice.</h1>
        <p style={{ fontSize: 20, lineHeight: 1.5, color: "var(--text-2)", margin: 0 }}>
          Your AI social media manager. Analyse what works, create posts in your own voice, and publish everywhere on time.
        </p>
        <div className="row"><Link className="btn btn-dark" href="/signup">Create your free account</Link></div>
      </section>
      <section className="grid-auto">
        {heads.map((h) => (
          <article key={h.label} className="card" style={{ borderTop: `4px solid ${h.border}` }}>
            <h2 style={{ color: h.color, fontSize: 22 }}>{h.label}</h2>
            <p style={{ margin: "8px 0 0", lineHeight: 1.5 }}>{h.blurb}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
