import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { WaitingRoomBoard } from "@/components/waiting-room/waiting-room-board";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Salle d'attente" };

export default async function WaitingRoomPage() {
  const user = await requireRole("SECRETARIAT");
  const doctors = await listDoctors(user);

  return (
    <>
      <PageHeader
        title="Salle d'attente"
        description="Ordre d'arrivée, temps d'attente en cours, appel et réaffectation. Mise à jour automatique."
      />
      <div className="max-w-4xl">
        <WaitingRoomBoard
          manage
          doctors={doctors}
          patientBasePath="/secretariat/patients"
          title="En direct"
        />
      </div>
    </>
  );
}
