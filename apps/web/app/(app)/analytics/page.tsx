import { AnalyticsView } from "@/components/AnalyticsView";
import { PageHeader } from "@/components/PageHeader";
import { api, type Me } from "@/lib/server";
import type { Account } from "@/lib/types";

export const metadata = { title: "Analyse" };

export default async function AnalyticsPage() {
  const [me, { accounts }] = await Promise.all([api<Me>("/me"), api<{ accounts: Account[] }>("/accounts")]);
  return (
    <>
      <PageHeader eyebrow="Analyse head" color="var(--analyse-text)" title="Performance" />
      <AnalyticsView hasAccounts={accounts.length > 0} hasBrand={Boolean(me.brand)} />
    </>
  );
}
