import Link from "next/link";
import { UserX } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { capitalize, formatDayLong, formatTime } from "@/lib/format";
import type { AbsenceCheckView } from "@/modules/follow-up/service";
import { AbsenceCheckButtons } from "./follow-up-controls";

/** Absences the practitioner is asked to confirm, in one click each. */
export function AbsenceChecksCard({
  checks,
  patientBasePath,
}: {
  checks: AbsenceCheckView[];
  patientBasePath: string;
}) {
  if (checks.length === 0) return null;
  // One line per patient: a single answer covers all of their pending absences.
  const byPatient = new Map<string, AbsenceCheckView[]>();
  for (const check of checks) {
    byPatient.set(check.patient.id, [...(byPatient.get(check.patient.id) ?? []), check]);
  }
  return (
    <Card className="border-warning/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <UserX className="text-warning size-5" aria-hidden />
          Absences à confirmer ({byPatient.size})
        </CardTitle>
        <CardDescription>
          Ces patients ne sont pas venus sans prévenir. Sont-ils toujours dans le parcours ?
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {[...byPatient.values()].map((group) => {
            const latest = group.at(-1)!;
            const name = `${latest.patient.firstName} ${latest.patient.lastName}`;
            return (
              <li
                key={latest.patient.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <span className="text-sm">
                  <Link
                    href={`${patientBasePath}/${latest.patient.id}`}
                    className="font-medium hover:underline"
                  >
                    {name}
                  </Link>
                  {group.length > 1 ? (
                    <span className="text-warning ml-2 text-xs font-medium">
                      {group.length} absences
                    </span>
                  ) : null}
                  {group.map((check) => (
                    <span key={check.id} className="text-muted-foreground block text-xs">
                      Absent {formatDayLong(check.appointment.startsAt)} à{" "}
                      {formatTime(check.appointment.startsAt)} ·{" "}
                      {capitalize(check.appointment.motive)}
                    </span>
                  ))}
                </span>
                <AbsenceCheckButtons checkId={latest.id} patientName={name} />
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
