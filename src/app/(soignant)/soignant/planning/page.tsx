import type { Metadata } from "next";
import { NewAppointmentDialog } from "@/components/agenda/new-appointment-dialog";
import { WeekPlanning } from "@/components/agenda/week-planning";
import { PageHeader } from "@/components/page-header";
import { addDays, parseDateParam, startOfWeek, toDateParam } from "@/lib/dates";
import { weekFiltersSchema } from "@/modules/appointments/schemas";
import { listWeekAppointments } from "@/modules/appointments/service";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { listPatientOptions } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Planning" };

export default async function SoignantPlanningPage({
  searchParams,
}: PageProps<"/soignant/planning">) {
  const user = await requireRole("SOIGNANT");
  const params = await searchParams;
  const filters = weekFiltersSchema.parse({
    doctorId: params.soignant || undefined,
    discipline: params.discipline || undefined,
    q: params.q || undefined,
  });
  const now = new Date();
  const weekStart = startOfWeek(
    parseDateParam(typeof params.semaine === "string" ? params.semaine : null) ?? now,
  );
  const [items, doctors, patients] = await Promise.all([
    listWeekAppointments(user, { start: weekStart, end: addDays(weekStart, 7) }, filters),
    listDoctors(user),
    listPatientOptions(user),
  ]);
  // A soignant books in their own agenda only.
  const bookable = doctors.filter((d) => d.id === user.id);

  return (
    <>
      <PageHeader
        title="Mon planning"
        description="Vos rendez-vous de la semaine. Fixez directement les suivants avec vos patients."
        actions={
          <NewAppointmentDialog
            patients={patients}
            doctors={bookable}
            defaultDate={toDateParam(now)}
          />
        }
      />
      <WeekPlanning
        basePath="/soignant/planning"
        weekStart={weekStart}
        items={items}
        doctors={doctors}
        filters={filters}
        canFilter={false}
        now={now}
      />
    </>
  );
}
