import type { ReactNode } from "react";
import { Sidebar } from "@/components/Sidebar";
import { api, type Me } from "@/lib/server";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const me = await api<Me>("/me");
  return (
    <div className="shell">
      <Sidebar name={me.user.name} brand={me.brand?.name ?? null} />
      <main className="main">{children}</main>
    </div>
  );
}
