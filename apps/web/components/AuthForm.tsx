"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Mark } from "./Mark";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const body = Object.fromEntries(form.entries());
    const res = await fetch(`/api/auth/${mode}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      router.replace(signup ? "/settings?welcome=1" : "/dashboard");
      router.refresh();
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(
      res.status === 429
        ? "Too many attempts. Wait a minute and try again."
        : (data.message ?? data.issues?.[0]?.message ?? "Something went wrong. Please try again."),
    );
    setBusy(false);
  }

  return (
    <main style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <form onSubmit={submit} className="card stack" style={{ width: "100%", maxWidth: 420, gap: 16, padding: 28 }}>
        <Link href="/" className="row" style={{ gap: 10, textDecoration: "none", color: "inherit" }}>
          <Mark height={26} />
          <span style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: 18 }}>Triceps Social</span>
        </Link>
        <h1 style={{ fontSize: 28 }}>{signup ? "Create your account" : "Welcome back"}</h1>
        {signup && (
          <label className="field">Your name
            <input className="input" name="name" autoComplete="name" required maxLength={120} />
          </label>
        )}
        <label className="field">Email
          <input className="input" name="email" type="email" autoComplete="email" required />
        </label>
        <label className="field">Password
          <input className="input" name="password" type="password" autoComplete={signup ? "new-password" : "current-password"} required minLength={signup ? 10 : 1} />
          {signup && <span className="tiny muted" style={{ fontWeight: 400 }}>At least 10 characters.</span>}
        </label>
        {error && <p role="alert" className="notice notice-bad" style={{ margin: 0 }}>{error}</p>}
        <button className="btn btn-dark" disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Log in"}</button>
        <p className="small muted" style={{ margin: 0 }}>
          {signup ? <>Already have an account? <Link href="/login">Log in</Link></> : <>New to Triceps? <Link href="/signup">Create an account</Link></>}
        </p>
      </form>
    </main>
  );
}
