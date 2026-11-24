import type { Metadata } from "next";
import { ExperienceDashboard } from "@/components/dashboard/experience-dashboard";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/modules/auth/session";
import { getDashboard } from "@/modules/dashboard/service";

export const metadata: Metadata = { title: "Expérience de mes patients" };

export default async function DoctorExperiencePage({
  searchParams,
}: PageProps<"/soignant/experience">) {
  const user = await requireRole("SOIGNANT");
  const params = await searchParams;
  // The service limits the view to this doctor's patients whatever the URL says.
  const data = await getDashboard(user, { period: params.periode, institute: params.institut });

  return (
    <>
      <PageHeader
        title="Expérience de mes patients"
        description="Indicateurs agrégés limités à vos patients."
      />
      <ExperienceDashboard data={data} />
    </>
  );
}
