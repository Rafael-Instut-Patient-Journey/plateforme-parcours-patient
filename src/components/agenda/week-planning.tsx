import Link from "next/link";
import { CalendarRange, ChevronLeft, ChevronRight, Phone } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { AppointmentStatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addDays, isSameDay, toDateParam } from "@/lib/dates";
import { capitalize, formatDayLong, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AppointmentItem } from "@/modules/appointments/service";
import { DISCIPLINES, DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import type { DoctorOption } from "@/modules/auth/service";

type Filters = { doctorId?: string; discipline?: string; q?: string };

const selectClass =
  "border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 h-9 rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]";

/**
 * The week, one column per day (« vue globale des plannings », meeting of
 * 19/11): every agenda with filters for the desk, the practitioner's own
 * agenda otherwise. Opening an appointment leads to the patient file.
 */
export function WeekPlanning({
  basePath,
  weekStart,
  items,
  doctors,
  filters,
  canFilter,
  now,
}: {
  /** Planning page of the space, e.g. /secretariat/planning. */
  basePath: string;
  weekStart: Date;
  items: AppointmentItem[];
  doctors: DoctorOption[];
  filters: Filters;
  canFilter: boolean;
  now: Date;
}) {
  const patientBase = basePath.replace(/\/planning$/, "/patients");
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).filter(
    (day, i) => i < 5 || items.some((item) => isSameDay(item.startsAt, day)),
  );
  const query = (week: Date) => {
    const params = new URLSearchParams({ semaine: toDateParam(week) });
    if (filters.doctorId) params.set("soignant", filters.doctorId);
    if (filters.discipline) params.set("discipline", filters.discipline);
    if (filters.q) params.set("q", filters.q);
    return `${basePath}?${params.toString()}`;
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="icon" aria-label="Semaine précédente">
            <Link href={query(addDays(weekStart, -7))}>
              <ChevronLeft aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={query(now)}>Cette semaine</Link>
          </Button>
          <Button asChild variant="outline" size="icon" aria-label="Semaine suivante">
            <Link href={query(addDays(weekStart, 7))}>
              <ChevronRight aria-hidden />
            </Link>
          </Button>
          <p className="ml-2 text-sm font-medium">
            Semaine du {formatDayLong(weekStart)} · {items.length} rendez-vous
          </p>
        </div>
        {canFilter ? (
          <form action={basePath} className="flex flex-wrap items-end gap-2" role="search">
            <input type="hidden" name="semaine" value={toDateParam(weekStart)} />
            <label className="sr-only" htmlFor="planning-doctor">
              Soignant
            </label>
            <select
              id="planning-doctor"
              name="soignant"
              defaultValue={filters.doctorId ?? ""}
              className={selectClass}
            >
              <option value="">Tous les soignants</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="planning-discipline">
              Discipline
            </label>
            <select
              id="planning-discipline"
              name="discipline"
              defaultValue={filters.discipline ?? ""}
              className={selectClass}
            >
              <option value="">Toutes les disciplines</option>
              {DISCIPLINES.map((d) => (
                <option key={d} value={d}>
                  {DISCIPLINE_LABELS[d]}
                </option>
              ))}
            </select>
            <Input
              name="q"
              defaultValue={filters.q}
              placeholder="Patient"
              aria-label="Rechercher un patient"
              className="w-40"
            />
            <Button type="submit" variant="secondary">
              Filtrer
            </Button>
          </form>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          icon={CalendarRange}
          title="Aucun rendez-vous cette semaine"
          description={canFilter ? "Modifiez les filtres ou changez de semaine." : undefined}
        />
      ) : (
        <div className="overflow-x-auto">
          <div
            className="grid min-w-[56rem] gap-3"
            style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
          >
            {days.map((day) => {
              const dayItems = items.filter((item) => isSameDay(item.startsAt, day));
              const today = isSameDay(day, now);
              return (
                <section
                  key={day.toISOString()}
                  aria-label={capitalize(formatDayLong(day))}
                  className={cn(
                    "bg-card min-h-32 rounded-xl border p-2",
                    today && "border-primary/50 ring-primary/20 ring-2",
                  )}
                >
                  <h2 className="mb-2 px-1 text-sm font-semibold">
                    {capitalize(formatDayLong(day))}
                    <span className="text-muted-foreground font-normal"> · {dayItems.length}</span>
                  </h2>
                  <ol className="space-y-1.5">
                    {dayItems.map((item) => (
                      <li
                        key={item.id}
                        className={cn(
                          "rounded-lg border p-2 text-xs",
                          (item.status === "CANCELLED" || item.status === "NO_SHOW") &&
                            "opacity-60",
                        )}
                      >
                        <p className="flex items-center justify-between gap-1 font-medium tabular-nums">
                          {formatTime(item.startsAt)}
                          {item.mode === "TELEPHONE" ? (
                            <Phone
                              className="text-muted-foreground size-3.5"
                              aria-label="Par téléphone"
                            />
                          ) : null}
                        </p>
                        <Link
                          href={`${patientBase}/${item.patient.id}`}
                          className="block truncate text-sm font-medium hover:underline"
                        >
                          {item.patient.firstName} {item.patient.lastName}
                        </Link>
                        {canFilter ? (
                          <p className="text-muted-foreground truncate">{item.doctor.name}</p>
                        ) : null}
                        <p className="text-muted-foreground truncate">{item.motive}</p>
                        <div className="mt-1">
                          <AppointmentStatusBadge status={item.status} />
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
