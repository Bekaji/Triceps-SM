import { AccountsManager } from "@/components/AccountsManager";
import { BrandForm } from "@/components/BrandForm";
import { PageHeader } from "@/components/PageHeader";
import { api, type Me } from "@/lib/server";
import type { Account } from "@/lib/types";

export const metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const [{ welcome }, me, { accounts }] = await Promise.all([searchParams, api<Me>("/me"), api<{ accounts: Account[] }>("/accounts")]);
  return (
    <>
      <PageHeader title={welcome ? "Welcome to Triceps" : "Settings"} />
      {welcome && (
        <p className="notice notice-info" style={{ margin: 0 }}>
          Two quick steps: tell Triceps about your brand, then connect your accounts.
        </p>
      )}
      <div className="row" style={{ alignItems: "flex-start", gap: 20 }}>
        <BrandForm brand={me.brand} />
        <AccountsManager accounts={accounts} />
      </div>
    </>
  );
}
