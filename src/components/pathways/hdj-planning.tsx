import Link from "next/link";
import { AlertTriangle, CalendarCheck, CalendarDays, CircleCheck, Hospital } from "lucide-react";
import { NewAppointmentDialog } from "@/components/agenda/new-appointment-dialog";
import { EmptyState } from "@/components/empty-state";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { capitalize, formatDate, formatDayLong, formatTime } from "@/lib/format";
import { DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import type { DoctorOption } from "@/modules/auth/service";
import type { CareToSchedule, HdjPlanning as Planning } from "@/modules/pathways/service";
import { ConvokeHdj, ScheduleHdj, type SessionOption } from "./hdj-controls";

const sessionLabel = (at: Date) => `${capitalize(formatDayLong(at))} · ${formatTime(at)}`;

/**
 * The day-hospital planning that replaces the shared spreadsheet: who is left
 * to schedule, the upcoming sessions and their capacity, the convocations, and
 * the first appointment to book with each soignant after the HDJ.
 */
export function HdjPlanning({
  basePath,
  planning,
  cares,
  practitioners,
  patients,
  appointmentDate,
}: {
  basePath: string;
  planning: Planning;
  cares: CareToSchedule[];
  practitioners: DoctorOption[];
  /** Default date of the first appointments (the day after the HDJ). */
  appointmentDate: string;
  patients: {
    id: string;
    firstName: string;
    lastName: string;
    institute: "RAFAEL" | "HARTMANN" | "SHAPTAL";
  }[];
}) {
  const sessions: SessionOption[] = planning.sessions.map((s) => ({
    value: s.at.toISOString(),
    label: `${sessionLabel(s.at)} (${s.pathways.length}/${planning.capacity})`,
    full: s.pathways.length >= planning.capacity,
  }));
  const link = (id: string, name: string) => (
    <Link href={`${basePath}/patients/${id}`} className="font-medium hover:underline">
      {name}
    </Link>
  );

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarDays className="text-primary size-5" aria-hidden />À planifier (
            {planning.toSchedule.length})
          </CardTitle>
          <CardDescription>
            Demandes acceptées : réservez une séance puis convoquez.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {planning.toSchedule.length === 0 ? (
            <EmptyState compact icon={CircleCheck} title="Tous les patients ont une séance" />
          ) : (
            <ul className="divide-y">
              {planning.toSchedule.map((p) => {
                const name = `${p.patient.firstName} ${p.patient.lastName}`;
                return (
                  <li key={p.id} className="space-y-2 py-3">
                    <p className="flex flex-wrap items-center gap-2 text-sm">
                      {link(p.patient.id, name)}
                      <InstituteBadge institute={p.patient.institute} />
                      {p.referral?.urgent ? (
                        <Badge variant="destructive" className="rounded-md">
                          <AlertTriangle aria-hidden />
                          Urgent
                        </Badge>
                      ) : null}
                    </p>
                    <ScheduleHdj pathwayId={p.id} patientName={name} sessions={sessions} />
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Hospital className="text-primary size-5" aria-hidden />
            Séances à venir · {planning.location}
          </CardTitle>
          <CardDescription>
            Bilan d&apos;environ 2 heures : nutrition, activité physique, psychologie, puis
            coordination. {planning.capacity} patients par séance.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            {planning.sessions.map((session) => (
              <li key={session.at.toISOString()} className="rounded-lg border p-3">
                <p className="flex items-center justify-between gap-2 text-sm font-medium">
                  {sessionLabel(session.at)}
                  <span className="text-muted-foreground text-xs font-normal">
                    {session.pathways.length}/{planning.capacity} patients
                  </span>
                </p>
                {session.pathways.length > 0 ? (
                  <ul className="mt-2 space-y-1.5">
                    {session.pathways.map((p) => {
                      const name = `${p.patient.firstName} ${p.patient.lastName}`;
                      return (
                        <li
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-sm"
                        >
                          <span className="flex items-center gap-2">
                            {link(p.patient.id, name)}
                            <InstituteBadge institute={p.patient.institute} />
                          </span>
                          {p.hdjConvokedAt ? (
                            <span className="text-success flex items-center gap-1 text-xs">
                              <CalendarCheck className="size-3.5" aria-hidden />
                              Convoqué le {formatDate(p.hdjConvokedAt)}
                            </span>
                          ) : (
                            <ConvokeHdj pathwayId={p.id} patientName={name} />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </li>
            ))}
          </ol>
          {planning.awaitingReview.length > 0 ? (
            <div className="bg-warning-soft mt-4 rounded-lg p-3 text-sm">
              <p className="text-warning font-medium">
                Hôpital de jour passé, bilan initial à saisir
              </p>
              <ul className="mt-1 space-y-1">
                {planning.awaitingReview.map((p) => (
                  <li key={p.id}>
                    {link(p.patient.id, `${p.patient.firstName} ${p.patient.lastName}`)}
                    {p.hdjAt ? ` · ${formatDate(p.hdjAt)}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="xl:col-span-2">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <CalendarCheck className="text-primary size-5" aria-hidden />
            Premiers rendez-vous à fixer ({cares.length})
          </CardTitle>
          <CardDescription>
            Le lendemain de l&apos;hôpital de jour, un premier rendez-vous avec chaque soignant des
            soins proposés. Les suivants sont fixés directement entre le soignant et le patient.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cares.length === 0 ? (
            <EmptyState
              compact
              icon={CircleCheck}
              title="Tous les premiers rendez-vous sont fixés"
            />
          ) : (
            <ul className="divide-y">
              {cares.map((care) => (
                <li
                  key={care.careId}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <span className="flex flex-wrap items-center gap-2 text-sm">
                    {link(care.patient.id, `${care.patient.firstName} ${care.patient.lastName}`)}
                    <Badge variant="secondary" className="rounded-md">
                      {DISCIPLINE_LABELS[care.discipline]}
                    </Badge>
                    {care.startedAt ? (
                      <span className="text-muted-foreground text-xs">
                        parcours débuté le {formatDate(care.startedAt)}
                      </span>
                    ) : null}
                  </span>
                  <NewAppointmentDialog
                    patients={patients}
                    doctors={practitioners.filter((d) => d.discipline === care.discipline)}
                    defaultDate={appointmentDate}
                    defaultPatientId={care.patient.id}
                    triggerLabel="Fixer le rendez-vous"
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
