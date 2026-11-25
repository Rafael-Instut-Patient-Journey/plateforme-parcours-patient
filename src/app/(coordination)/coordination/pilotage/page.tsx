import type { Metadata } from "next";
import { PathwayIndicators } from "@/components/analytics/pathway-indicators";
import { PageHeader } from "@/components/page-header";
import { getPathwayIndicators } from "@/modules/analytics/service";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Pilotage" };

export default async function PilotagePage() {
  const user = await requireRole("COORDINATION");
  const data = await getPathwayIndicators(user);
  return (
    <>
      <PageHeader
        title="Pilotage"
        description="Indicateurs de parcours : demandes, délais, assiduité, rappels et résultats."
      />
      <PathwayIndicators data={data} />
    </>
  );
}
