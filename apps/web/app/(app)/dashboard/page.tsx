import Link from "next/link";
import { ConnectSandbox } from "@/components/ConnectSandbox";
import { PageHeader } from "@/components/PageHeader";
import { PlatformBadge, platformLabel } from "@/components/PlatformBadge";
import { StatusTag } from "@/components/StatusTag";
import { when } from "@/lib/format";
import { api, type Me } from "@/lib/server";
import type { Account, Post } from "@/lib/types";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const [me, { posts }, { accounts }] = await Promise.all([
    api<Me>("/me"),
    api<{ posts: Post[] }>(`/posts?from=${encodeURIComponent(new Date(Date.now() - 86_400_000).toISOString())}&limit=6`),
    api<{ accounts: Account[] }>("/accounts"),
  ]);
  const upcoming = posts.filter((p) => p.status !== "cancelled").slice(0, 5);

  return (
    <>
      <PageHeader eyebrow="Three heads. One voice." title={`Hello, ${me.user.name.split(" ")[0]}`}>
        <Link className="btn btn-dark" href="/create">New post</Link>
      </PageHeader>

      {!me.brand && (
        <p className="notice notice-info" style={{ margin: 0 }}>
          Tell Triceps about your brand so it can write in your voice. <Link href="/settings">Set up your brand profile</Link>
        </p>
      )}

      <section className="grid-auto" aria-label="The three heads">
        <article className="card card-analyse stack">
          <h2 style={{ color: "var(--analyse-text)", fontSize: 20 }}>Analyse</h2>
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            See which platforms, posts and times work best. Triceps only analyses your data when you ask.
          </p>
          <div><Link className="btn btn-analyse" href="/analytics">Run an analysis</Link></div>
        </article>

        <article className="card card-create">
          <form action="/create" className="stack">
            <h2 style={{ color: "var(--create-text)", fontSize: 20 }}>Create</h2>
            <label className="field">What do you want to post about?
              <textarea className="input" name="brief" rows={3} placeholder="Registration opens Monday for our youth forum…" />
            </label>
            <div><button className="btn btn-create">Draft with Triceps</button></div>
          </form>
        </article>

        <article className="card card-publish stack">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h2 style={{ color: "var(--publish-text)", fontSize: 20 }}>Publish</h2>
            <span className="tiny muted">Up next</span>
          </div>
          {upcoming.length === 0 ? (
            <p className="muted small" style={{ margin: 0 }}>Nothing scheduled yet.</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              {upcoming.map((p) => (
                <li key={p.id} className="row" style={{ flexWrap: "nowrap", gap: 12 }}>
                  <PlatformBadge platform={p.platform} />
                  <span className="small" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.text || "(media only)"}</span>
                  {p.status === "scheduled" ? <span className="tiny muted" style={{ whiteSpace: "nowrap" }}>{when(p.publishAt)}</span> : <StatusTag status={p.status} />}
                </li>
              ))}
            </ul>
          )}
          <Link href="/calendar" className="small" style={{ fontWeight: 600 }}>Open calendar</Link>
        </article>
      </section>

      <section className="card stack" aria-labelledby="accounts-h">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2 id="accounts-h" style={{ fontSize: 18 }}>Connected accounts</h2>
          <Link href="/settings" className="small">Manage</Link>
        </div>
        {accounts.length === 0 ? (
          <div className="row">
            <p className="muted small" style={{ margin: 0, flex: "1 1 260px" }}>
              Real LinkedIn, X, Meta and TikTok logins arrive next. Until then, demo accounts let you try everything.
            </p>
            <ConnectSandbox />
          </div>
        ) : (
          <div className="grid-auto" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
            {accounts.map((a) => (
              <div key={a.id} className="row" style={{ flexWrap: "nowrap", border: "1px solid var(--line)", borderRadius: 10, padding: 10 }}>
                <PlatformBadge platform={a.platform} />
                <div>
                  <div style={{ fontWeight: 600 }}>{platformLabel(a.platform)}</div>
                  <div className="tiny muted">{a.handle}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
