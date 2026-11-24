import type { Metadata } from "next";
import { ExperienceDashboard } from "@/components/dashboard/experience-dashboard";
import { PageHeader } from "@/components/page-header";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { getDashboard } from "@/modules/dashboard/service";

export const metadata: Metadata = { title: "Expérience patient" };

export default async function CoordinationExperiencePage({
  searchParams,
}: PageProps<"/coordination/experience">) {
  const user = await requireRole("COORDINATION");
  const params = await searchParams;
  const [data, doctors] = await Promise.all([
    getDashboard(user, {
      period: params.periode,
      institute: params.institut,
      doctorId: params.soignant,
    }),
    listDoctors(user),
  ]);

  return (
    <>
      <PageHeader
        title="Expérience patient"
        description="Satisfaction, recommandation, réponses et attente, issus des questionnaires et des passages en salle d'attente."
      />
      <ExperienceDashboard data={data} doctors={doctors} />
    </>
  );
}
