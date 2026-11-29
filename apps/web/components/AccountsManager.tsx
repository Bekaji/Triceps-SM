"use client";

import { useRouter } from "next/navigation";
import { call } from "@/lib/client";
import type { Account } from "@/lib/types";
import { ConnectSandbox } from "./ConnectSandbox";
import { PlatformBadge, platformLabel } from "./PlatformBadge";

export function AccountsManager({ accounts }: { accounts: Account[] }) {
  const router = useRouter();
  async function disconnect(a: Account) {
    if (!confirm(`Disconnect ${platformLabel(a.platform)} (${a.handle})? Its scheduled posts will be removed.`)) return;
    await call(`accounts/${a.id}`, { method: "DELETE" });
    router.refresh();
  }
  return (
    <section className="card stack" style={{ flex: "1 1 320px" }} aria-labelledby="acc-h">
      <h2 id="acc-h" style={{ fontSize: 18 }}>Connected accounts</h2>
      {accounts.length === 0 && <p className="small muted" style={{ margin: 0 }}>No accounts connected yet.</p>}
      {accounts.map((a) => (
        <div key={a.id} className="row" style={{ flexWrap: "nowrap", gap: 12 }}>
          <PlatformBadge platform={a.platform} />
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>{platformLabel(a.platform)}</div>
            <div className="tiny muted">{a.handle}</div>
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => disconnect(a)}>Disconnect</button>
        </div>
      ))}
      <p className="tiny muted" style={{ margin: 0 }}>
        Real LinkedIn, X, Meta and TikTok logins are coming next. Demo accounts let you try the whole flow now; their posts are not really published.
      </p>
      {accounts.length === 0 && <ConnectSandbox />}
    </section>
  );
}
