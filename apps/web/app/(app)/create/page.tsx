import { Composer } from "@/components/Composer";
import { PageHeader } from "@/components/PageHeader";
import { api, type Me } from "@/lib/server";
import type { Account, SkillInfo } from "@/lib/types";

export const metadata = { title: "Create" };

export default async function CreatePage({ searchParams }: { searchParams: Promise<{ brief?: string }> }) {
  const [{ brief }, me, { skills }, { accounts }] = await Promise.all([
    searchParams,
    api<Me>("/me"),
    api<{ skills: SkillInfo[] }>("/skills"),
    api<{ accounts: Account[] }>("/accounts"),
  ]);
  return (
    <>
      <PageHeader eyebrow="Create head" color="var(--create-text)" title="New post" />
      <Composer
        initialBrief={brief ?? ""}
        hasBrand={Boolean(me.brand)}
        skills={skills}
        connected={[...new Set(accounts.map((a) => a.platform))]}
      />
    </>
  );
}
