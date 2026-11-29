"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Mark } from "./Mark";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/analytics", label: "Analyse", dot: "var(--analyse)" },
  { href: "/create", label: "Create", dot: "var(--create)" },
  { href: "/calendar", label: "Publish", dot: "var(--publish)" },
  { href: "/skills", label: "Skills" },
  { href: "/settings", label: "Settings" },
];

export function Sidebar({ name, brand }: { name: string; brand: string | null }) {
  const path = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <nav aria-label="Main" className="sidebar">
      <div className="row brand-block" style={{ gap: 8, padding: "0 8px 18px", flexWrap: "nowrap" }}>
        <Mark height={20} />
        <span style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: 18, whiteSpace: "nowrap" }}>Triceps Social</span>
      </div>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className="nav" aria-current={path.startsWith(n.href) ? "page" : undefined}>
          {n.dot && <span aria-hidden="true" className="dot" style={{ background: n.dot }} />}
          {n.label}
        </Link>
      ))}
      <div className="user-block" style={{ marginTop: "auto", padding: 12, border: "1px solid var(--line)", borderRadius: 12, fontSize: 14 }}>
        <div style={{ fontWeight: 600 }}>{brand ?? "No brand yet"}</div>
        <div className="muted">{name}</div>
        <button type="button" onClick={logout} className="btn btn-ghost btn-sm" style={{ marginTop: 10, width: "100%" }}>Log out</button>
      </div>
    </nav>
  );
}
