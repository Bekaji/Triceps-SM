"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { call } from "@/lib/client";

/** Until real platform logins land (M2+), demo accounts let people try the whole flow. */
export function ConnectSandbox({ label = "Connect demo accounts" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-dark"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await call("accounts/sandbox", { method: "POST", body: {} });
        router.refresh();
        setBusy(false);
      }}
    >
      {busy ? "Connecting…" : label}
    </button>
  );
}
