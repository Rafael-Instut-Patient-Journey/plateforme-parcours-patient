import type { Metadata } from "next";
import { DoctorConsole } from "@/components/doctor/doctor-console";
import { DoctorDayList } from "@/components/doctor/doctor-day-list";
import { PageHeader } from "@/components/page-header";
import { WaitingRoomBoard } from "@/components/waiting-room/waiting-room-board";
import { capitalize, formatDayLong } from "@/lib/format";
import { requireRole } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function DoctorHomePage() {
  const user = await requireRole("MEDECIN");

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description={`Bonjour ${user.name} · ${capitalize(formatDayLong(new Date()))}`}
      />
      <div className="space-y-6">
        <DoctorConsole doctorId={user.id} />
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <DoctorDayList />
          <WaitingRoomBoard compact patientBasePath="/medecin/patients" />
        </div>
      </div>
    </>
  );
}
