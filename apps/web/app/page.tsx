const heads = [
  { id: "analyse", label: "Analyse", color: "var(--analyse)", blurb: "Read your audience like a strategist." },
  { id: "create", label: "Create", color: "var(--create)", blurb: "Text, images, voice and sub-60s video in your own style." },
  { id: "publish", label: "Publish", color: "var(--publish)", blurb: "Schedule once. Land on Meta, X, LinkedIn and TikTok on time." },
];

// The Triceps company mark, "Three Arcs": three concepts raised by one driver, technology.
const ARCS = [
  { r: 20, color: "var(--analyse)" },
  { r: 13, color: "var(--create)" },
  { r: 6, color: "var(--publish)" },
];

function Mark({ height = 40 }: { height?: number }) {
  return (
    <svg height={height} width={(height * 48) / 28} viewBox="0 10 48 28" role="img" aria-label="Triceps">
      <g fill="none" strokeWidth={4.5} strokeLinecap="round">
        {ARCS.map(({ r, color }) => (
          <path key={r} d={`M ${24 - r} 34 A ${r} ${r} 0 0 1 ${24 + r} 34`} stroke={color} />
        ))}
      </g>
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
