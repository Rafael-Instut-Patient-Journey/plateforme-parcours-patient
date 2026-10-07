import type { Metadata } from "next";
import { AgendaBoard } from "@/components/agenda/agenda-board";
import { DayNav } from "@/components/agenda/day-nav";
import { NewAppointmentDialog } from "@/components/agenda/new-appointment-dialog";
import { PageHeader } from "@/components/page-header";
import { WaitingRoomBoard } from "@/components/waiting-room/waiting-room-board";
import { dayRange, isSameDay, toDateParam } from "@/lib/dates";
import { capitalize, formatDayLong } from "@/lib/format";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { listPatientOptions } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Accueil du jour" };

export default async function SecretariatHomePage({ searchParams }: PageProps<"/secretariat">) {
  const user = await requireRole("SECRETARIAT");
  const { date } = await searchParams;
  const { start } = dayRange(typeof date === "string" ? date : null);
  const dateParam = toDateParam(start);
  const isToday = isSameDay(start, new Date());
  const [doctors, patients] = await Promise.all([listDoctors(user), listPatientOptions(user)]);

  return (
    <>
      <PageHeader
        title={isToday ? "Accueil du jour" : "Agenda"}
        description={capitalize(formatDayLong(start))}
        actions={
          <>
            <DayNav basePath="/secretariat" date={dateParam} isToday={isToday} />
            <NewAppointmentDialog patients={patients} doctors={doctors} defaultDate={dateParam} />
          </>
        }
      />
      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        <AgendaBoard
          date={dateParam}
          isToday={isToday}
          doctors={doctors}
          patientBasePath="/secretariat/patients"
        />
        {isToday ? (
          <WaitingRoomBoard
            manage
            compact
            doctors={doctors}
            patientBasePath="/secretariat/patients"
          />
        ) : null}
      </div>
    </>
  );
}
