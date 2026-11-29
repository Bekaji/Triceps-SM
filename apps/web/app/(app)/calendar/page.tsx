import Link from "next/link";
import { PageHeader } from "@/components/PageHeader";
import { WeekView } from "@/components/WeekView";
import { api } from "@/lib/server";
import type { Post } from "@/lib/types";

export const metadata = { title: "Publish" };

function weekStart(offset: number): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7); // Monday
  return d;
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const offset = Math.max(-52, Math.min(52, Number((await searchParams).week ?? 0) || 0));
  const start = weekStart(offset);
  const end = new Date(start.getTime() + 7 * 86_400_000);
  const { posts } = await api<{ posts: Post[] }>(`/posts?from=${encodeURIComponent(start.toISOString())}&limit=500`);
  const week = posts.filter((p) => new Date(p.publishAt) < end);
  const title = `Week of ${start.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}`;

  return (
    <>
      <PageHeader eyebrow="Publish head" color="var(--publish-text)" title={title}>
        <Link className="btn btn-ghost btn-sm" href={`/calendar?week=${offset - 1}`}>Previous week</Link>
        {offset !== 0 && <Link className="btn btn-ghost btn-sm" href="/calendar">This week</Link>}
        <Link className="btn btn-ghost btn-sm" href={`/calendar?week=${offset + 1}`}>Next week</Link>
        <Link className="btn btn-dark btn-sm" href="/create">New post</Link>
      </PageHeader>
      <WeekView start={start.toISOString()} posts={week} />
    </>
  );
}
