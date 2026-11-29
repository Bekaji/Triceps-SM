import type { ReactNode } from "react";

export function PageHeader({ eyebrow, color, title, children }: { eyebrow?: string; color?: string; title: string; children?: ReactNode }) {
  return (
    <header className="row" style={{ justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
      <div>
        {eyebrow && <p className="eyebrow" style={{ color: color ?? "var(--muted)" }}>{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
      </div>
      {children && <div className="row">{children}</div>}
    </header>
  );
}
