import type { Metadata } from "next";
import Link from "next/link";
import { DoctorConsole } from "@/components/doctor/doctor-console";
import { DoctorDayList } from "@/components/doctor/doctor-day-list";
import { PageHeader } from "@/components/page-header";
import { PatientTable } from "@/components/patients/patient-table";
import { WaitingRoomBoard } from "@/components/waiting-room/waiting-room-board";
import { capitalize, formatDayLong } from "@/lib/format";
import { requireRole } from "@/modules/auth/session";
import { listPatients } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function CoordinationHomePage() {
  const user = await requireRole("COORDINATION");
  const referred = await listPatients(user, { coordinatorId: user.id });

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description={`Bonjour ${user.name} · ${capitalize(formatDayLong(new Date()))}`}
      />
      <div className="space-y-6">
        <DoctorConsole doctorId={user.id} patientBasePath="/coordination/patients" />
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <DoctorDayList doctorId={user.id} patientBasePath="/coordination/patients" />
          <WaitingRoomBoard compact patientBasePath="/coordination/patients" />
        </div>
        <section aria-labelledby="referred-title" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="referred-title" className="font-semibold">
              Patients dont vous êtes la référente ({referred.length})
            </h2>
            <Link
              href="/coordination/patients?referente=1"
              className="text-primary text-sm font-medium hover:underline"
            >
              Voir la liste
            </Link>
          </div>
          <PatientTable
            patients={referred.slice(0, 8)}
            basePath="/coordination/patients"
            showDoctor={false}
          />
        </section>
      </div>
    </>
  );
}
