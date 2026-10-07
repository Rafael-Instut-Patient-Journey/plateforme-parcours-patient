"use client";

import { Armchair, CheckCheck, Megaphone, Stethoscope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-action";
import { useNow } from "@/hooks/use-now";
import { formatMinutes, minutesBetween } from "@/lib/format";
import { callPatientAction, finishConsultationAction } from "@/modules/appointments/actions";

/** Today's visit of this patient with the current doctor, with its next action. */
export function VisitBanner({
  appointmentId,
  status,
  since,
}: {
  appointmentId: string;
  status: "ARRIVED" | "IN_CONSULTATION";
  since: string;
}) {
  const now = useNow(15_000);
  const { pending, run } = useServerAction();
  const minutes = formatMinutes(minutesBetween(since, now));

  if (status === "IN_CONSULTATION") {
    return (
      <div className="bg-info-soft text-info flex flex-wrap items-center gap-3 rounded-xl px-4 py-3">
        <Stethoscope className="size-5" aria-hidden />
        <p className="flex-1 font-medium">Consultation en cours depuis {minutes}</p>
        <Button
          variant="outline"
          className="bg-card"
          disabled={pending}
          onClick={() => run(() => finishConsultationAction(appointmentId))}
        >
          <CheckCheck aria-hidden />
          Terminer la consultation
        </Button>
      </div>
    );
  }

  return (
    <div className="bg-warning-soft text-warning flex flex-wrap items-center gap-3 rounded-xl px-4 py-3">
      <Armchair className="size-5" aria-hidden />
      <p className="flex-1 font-medium">En salle d&apos;attente depuis {minutes}</p>
      <Button disabled={pending} onClick={() => run(() => callPatientAction(appointmentId))}>
        <Megaphone aria-hidden />
        Appeler le patient
      </Button>
    </div>
  );
}
