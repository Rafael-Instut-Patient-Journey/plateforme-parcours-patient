import { CalendarClock, Phone } from "lucide-react";
import { AppointmentStatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toDateParam } from "@/lib/dates";
import { capitalize, formatDayLong, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppointmentItem } from "@/modules/appointments/service";
import { splitAppointments } from "@/modules/appointments/timeline";

/** Appointments of the same day together (« regroupés le même jour », meeting of 19/11). */
function groupByDay(items: AppointmentItem[]) {
  const groups = new Map<string, AppointmentItem[]>();
  for (const item of items) {
    const key = toDateParam(item.startsAt);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()];
}

function AppointmentList({ items, empty }: { items: AppointmentItem[]; empty: string }) {
  if (items.length === 0) return <p className="text-muted-foreground text-sm">{empty}</p>;
  return (
    <ol className="space-y-2">
      {groupByDay(items).map((day) => (
        <li key={day[0].id} className={cn(day.length > 1 && "bg-muted/40 rounded-lg p-2")}>
          <p className="text-sm font-medium">
            {capitalize(formatDayLong(day[0].startsAt))}
            {day.length > 1 ? (
              <span className="text-muted-foreground font-normal">
                {" "}
                · {day.length} rendez-vous le même jour
              </span>
            ) : null}
          </p>
          <ul className="divide-y">
            {day.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 py-1.5 text-sm"
              >
                <span className="w-12 font-medium tabular-nums">{formatTime(item.startsAt)}</span>
                <span className="text-muted-foreground min-w-40 flex-1">
                  {item.doctor.name} — {item.motive}
                  {item.mode === "TELEPHONE" ? (
                    <span className="text-foreground ml-1.5 inline-flex items-center gap-1 text-xs">
                      <Phone className="size-3.5" aria-hidden />
                      par téléphone
                    </span>
                  ) : null}
                </span>
                <AppointmentStatusBadge status={item.status} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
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
