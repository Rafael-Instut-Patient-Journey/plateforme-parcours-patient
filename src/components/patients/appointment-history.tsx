import { CalendarClock } from "lucide-react";
import { AppointmentStatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { capitalize, formatDayLong, formatTime } from "@/lib/format";
import type { AppointmentItem } from "@/modules/appointments/service";

const OPEN_STATUSES = new Set(["SCHEDULED", "ARRIVED", "IN_CONSULTATION"]);

export function splitAppointments(appointments: AppointmentItem[], now = new Date()) {
  const upcoming = appointments
    .filter((a) => OPEN_STATUSES.has(a.status) && a.startsAt >= startOfToday(now))
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
  const past = appointments.filter((a) => !upcoming.includes(a));
  return { upcoming, past };
}

function startOfToday(now: Date) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

function AppointmentList({ items, empty }: { items: AppointmentItem[]; empty: string }) {
  if (items.length === 0) return <p className="text-muted-foreground text-sm">{empty}</p>;
  return (
    <ul className="divide-y">
      {items.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
          <span className="w-56 font-medium">
            {capitalize(formatDayLong(item.startsAt))} · {formatTime(item.startsAt)}
          </span>
          <span className="text-muted-foreground min-w-40 flex-1">
            {item.doctor.name} — {item.motive}
          </span>
          <AppointmentStatusBadge status={item.status} />
        </li>
      ))}
    </ul>
  );
}

export function AppointmentHistory({
  appointments,
  action,
}: {
  appointments: AppointmentItem[];
  action?: React.ReactNode;
}) {
  const { upcoming, past } = splitAppointments(appointments);
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="text-primary size-5" aria-hidden />
          Rendez-vous
        </CardTitle>
        {action}
      </CardHeader>
      <CardContent className="space-y-5">
        <section className="space-y-1">
          <h3 className="text-muted-foreground text-xs font-medium uppercase">À venir</h3>
          <AppointmentList items={upcoming} empty="Aucun rendez-vous à venir." />
        </section>
        <section className="space-y-1">
          <h3 className="text-muted-foreground text-xs font-medium uppercase">Historique</h3>
          <AppointmentList items={past.slice(0, 12)} empty="Aucun rendez-vous passé." />
        </section>
      </CardContent>
    </Card>
  );
}
