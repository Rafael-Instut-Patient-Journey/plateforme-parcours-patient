import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardPen, Hospital, Inbox, PhoneCall } from "lucide-react";
import { DoctorConsole } from "@/components/doctor/doctor-console";
import { DoctorDayList } from "@/components/doctor/doctor-day-list";
import { AbsenceChecksCard } from "@/components/follow-up/absence-checks-card";
import { LostAlertsCard } from "@/components/follow-up/lost-alerts-card";
import { PageHeader } from "@/components/page-header";
import { OverviewTiles } from "@/components/pathways/overview-tiles";
import { PathwaysTable } from "@/components/pathways/pathways-table";
import { WaitingRoomBoard } from "@/components/waiting-room/waiting-room-board";
import { capitalize, formatDayLong } from "@/lib/format";
import { requireRole } from "@/modules/auth/session";
import {
  listAbsenceChecks,
  listLostToFollowUpAlerts,
  recallCounts,
} from "@/modules/follow-up/service";
import { listCaresToSchedule, listPathways, pathwayOverview } from "@/modules/pathways/service";

export const metadata: Metadata = { title: "Tableau de bord" };

export default async function CoordinationHomePage() {
  const user = await requireRole("COORDINATION");
  const [overview, reviewsDue, cares, alerts, absences, recalls] = await Promise.all([
    pathwayOverview(user),
    listPathways(user, { reviewDue: true, coordinatorId: user.id }),
    listCaresToSchedule(user),
    listLostToFollowUpAlerts(user),
    listAbsenceChecks(user),
    recallCounts(user),
  ]);

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        description={`Bonjour ${user.name} · ${capitalize(formatDayLong(new Date()))}`}
      />
      <div className="space-y-6">
        <OverviewTiles
          tiles={[
            {
              href: "/coordination/demandes",
              label: "Demandes à traiter",
              value: overview.toTreat,
              detail: `${overview.inCommission} en commission`,
              icon: Inbox,
            },
            {
              href: "/coordination/hdj",
              label: "Hôpitaux de jour à planifier",
              value: overview.hdjToSchedule,
              detail: `${overview.hdjUpcoming} séances réservées`,
              icon: Hospital,
            },
            {
              href: "/coordination/parcours?vue=bilans",
              label: "Bilans à prévoir",
              value: overview.reviewsDue,
              detail: `${overview.active} parcours en cours`,
              icon: ClipboardPen,
            },
            {
              href: "/coordination/rappels",
              label: "Patients à rappeler",
              value: recalls.open,
              detail: `${recalls.high} en priorité haute · ${cares.length} premiers RDV à fixer`,
              icon: PhoneCall,
            },
          ]}
        />
        <LostAlertsCard alerts={alerts} />
        <AbsenceChecksCard checks={absences} patientBasePath="/coordination/patients" />
        <DoctorConsole doctorId={user.id} patientBasePath="/coordination/patients" />
        <section aria-labelledby="reviews-title" className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="reviews-title" className="font-semibold">
              Mes bilans à prévoir ({reviewsDue.length})
            </h2>
            <Link
              href="/coordination/parcours?vue=bilans&referente=1"
              className="text-primary text-sm font-medium hover:underline"
            >
              Voir mes parcours
            </Link>
          </div>
          <PathwaysTable pathways={reviewsDue.slice(0, 8)} basePath="/coordination" />
        </section>
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <DoctorDayList doctorId={user.id} patientBasePath="/coordination/patients" />
          <WaitingRoomBoard compact patientBasePath="/coordination/patients" />
        </div>
      </div>
    </>
  );
}
