import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { HdjPlanning } from "@/components/pathways/hdj-planning";
import { addDays, toDateParam } from "@/lib/dates";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { getHdjPlanning, listCaresToSchedule } from "@/modules/pathways/service";
import { listPatientOptions } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Hôpital de jour" };

export default async function CoordinationHdjPage() {
  const user = await requireRole("COORDINATION");
  const [planning, cares, practitioners, patients] = await Promise.all([
    getHdjPlanning(user),
    listCaresToSchedule(user),
    listDoctors(user),
    listPatientOptions(user),
  ]);

  return (
    <>
      <PageHeader
        title="Hôpital de jour"
        description="Planning des bilans d'entrée, convocations et premiers rendez-vous de soins."
      />
      <HdjPlanning
        basePath="/coordination"
        planning={planning}
        cares={cares}
        practitioners={practitioners}
        patients={patients}
        appointmentDate={toDateParam(addDays(new Date(), 1))}
      />
    </>
  );
}
