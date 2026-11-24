import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { AddRecallDialog } from "@/components/follow-up/recall-controls";
import { RecallsBoard } from "@/components/follow-up/recalls-board";
import { requireRole } from "@/modules/auth/session";
import { listRecalls } from "@/modules/follow-up/service";
import { listPatientOptions } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Patients à rappeler" };

export default async function CoordinationRecallsPage({
  searchParams,
}: PageProps<"/coordination/rappels">) {
  const user = await requireRole("COORDINATION");
  const { statut } = await searchParams;
  const status = statut === "clos" ? "RESOLU" : "OUVERT";
  const [recalls, open, patients] = await Promise.all([
    listRecalls(user, status),
    status === "OUVERT" ? Promise.resolve(null) : listRecalls(user, "OUVERT"),
    listPatientOptions(user),
  ]);

  return (
    <>
      <PageHeader
        title="Patients à rappeler"
        description="Classés par priorité automatique : absences, tentatives sans réponse, absence de rendez-vous, urgence."
        actions={<AddRecallDialog patients={patients} />}
      />
      <RecallsBoard
        basePath="/coordination"
        status={status}
        recalls={recalls}
        counts={{ open: (open ?? recalls).length }}
      />
    </>
  );
}
