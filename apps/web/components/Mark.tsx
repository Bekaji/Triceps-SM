// The Triceps company mark, "Three Arcs": three concepts raised by one driver, technology.
const ARCS = [
  { r: 20, color: "var(--analyse)" },
  { r: 13, color: "var(--create)" },
  { r: 6, color: "var(--publish)" },
];

export function Mark({ height = 28, label = "Triceps" }: { height?: number; label?: string }) {
  return (
    <svg height={height} width={(height * 48) / 28} viewBox="0 10 48 28" role="img" aria-label={label}>
      <g fill="none" strokeWidth={4.5} strokeLinecap="round">
        {ARCS.map(({ r, color }) => (
          <path key={r} d={`M ${24 - r} 34 A ${r} ${r} 0 0 1 ${24 + r} 34`} stroke={color} />
        ))}
      </g>
    </svg>
  );
}
