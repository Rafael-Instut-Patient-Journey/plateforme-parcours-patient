import type { Metadata } from "next";
import Link from "next/link";
import { DoctorConsole } from "@/components/doctor/doctor-console";
import { DoctorDayList } from "@/components/doctor/doctor-day-list";
import { KpiTiles } from "@/components/dashboard/kpi-tiles";
import { AbsenceChecksCard } from "@/components/follow-up/absence-checks-card";
import { PageHeader } from "@/components/page-header";
import { WaitingRoomBoard } from "@/components/waiting-room/waiting-room-board";
import { capitalize, formatDayLong } from "@/lib/format";
import { requireRole } from "@/modules/auth/session";
import { getDashboard } from "@/modules/dashboard/service";
import { listAbsenceChecks } from "@/modules/follow-up/service";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function DoctorHomePage() {
  const user = await requireRole("SOIGNANT");
  const [experience, absences] = await Promise.all([
    getDashboard(user, {}),
    listAbsenceChecks(user),
  ]);

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description={`Bonjour ${user.name} · ${capitalize(formatDayLong(new Date()))}`}
      />
      <div className="space-y-6">
        <AbsenceChecksCard checks={absences} patientBasePath="/soignant/patients" />
        <DoctorConsole doctorId={user.id} />
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <DoctorDayList />
          <WaitingRoomBoard compact patientBasePath="/soignant/patients" />
        </div>
        <section aria-labelledby="experience-title" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="experience-title" className="font-semibold">
              Satisfaction de mes patients · 6 derniers mois
            </h2>
            <Link
              href="/soignant/experience"
              className="text-primary text-sm font-medium hover:underline"
            >
              Voir le détail
            </Link>
          </div>
          <KpiTiles data={experience} />
        </section>
      </div>
    </>
  );
}
