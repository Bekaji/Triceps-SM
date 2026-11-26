const heads = [
  { id: "analyse", label: "Analyse", color: "var(--analyse)", blurb: "Read your audience like a strategist." },
  { id: "create", label: "Create", color: "var(--create)", blurb: "Text, images, voice and sub-60s video in your own style." },
  { id: "publish", label: "Publish", color: "var(--publish)", blurb: "Schedule once. Land on Meta, X, LinkedIn and TikTok on time." },
];

function Mark({ size = 56 }: { size?: number }) {
  const colors = ["var(--analyse)", "var(--create)", "var(--publish)"];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-label="Triceps">
      {colors.map((c, i) => {
        const r = 20 - i * 6;
        return <path key={c} d={`M ${24 - r} 30 A ${r} ${r} 0 0 1 ${24 + r} 30`} fill="none" stroke={c} strokeWidth={4} strokeLinecap="round" />;
      })}
    </svg>
  );
}

export default function Home() {
  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: "64px 16px" }}>
      <Mark />
      <h1 style={{ fontSize: "clamp(2.2rem, 6vw, 3.6rem)", margin: "16px 0 8px" }}>Triceps Social</h1>
      <p style={{ fontSize: "1.25rem", color: "var(--muted)", margin: 0 }}>Three heads. One voice.</p>
      <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16, marginTop: 48 }}>
        {heads.map((h) => (
          <article key={h.id} style={{ background: "var(--card)", border: "1px solid var(--line)", borderTop: `4px solid ${h.color}`, borderRadius: 12, padding: 24 }}>
            <h2 style={{ margin: "0 0 8px", color: h.color }}>{h.label}</h2>
            <p style={{ margin: 0 }}>{h.blurb}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
