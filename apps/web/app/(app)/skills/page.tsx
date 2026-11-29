import { PageHeader } from "@/components/PageHeader";
import { SkillsManager } from "@/components/SkillsManager";
import { api } from "@/lib/server";
import type { SkillInfo } from "@/lib/types";

export const metadata = { title: "Skills" };

export default async function SkillsPage() {
  const { skills } = await api<{ skills: SkillInfo[] }>("/skills");
  return (
    <>
      <PageHeader eyebrow="Teach Triceps new jobs" title="Skills" />
      <SkillsManager skills={skills} />
    </>
  );
}
