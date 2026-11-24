"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCheck, FileText, Megaphone, Stethoscope, Users } from "lucide-react";
import { useWaitingRoom } from "@/components/waiting-room/waiting-room-board";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useServerAction } from "@/hooks/use-action";
import { useNow } from "@/hooks/use-now";
import { formatMinutes, minutesBetween } from "@/lib/format";
import { callNextPatientAction, finishConsultationAction } from "@/modules/appointments/actions";

/**
 * The doctor's main control: current consultation, or "call the next patient".
 * Fed by the same live waiting-room query as the secretariat screen.
 */
export function DoctorConsole({
  doctorId,
  patientBasePath = "/soignant/patients",
}: {
  doctorId: string;
  patientBasePath?: string;
}) {
  const { data } = useWaitingRoom();
  const now = useNow(15_000);
  const router = useRouter();
  const { pending, run } = useServerAction();

  const current = data?.inConsultation.find((c) => c.doctorId === doctorId);
  const mine = data?.waiting.filter((w) => w.doctorId === doctorId) ?? [];
  const next = mine[0];

  if (!data) {
    return <div className="bg-muted h-28 animate-pulse rounded-xl" aria-busy />;
  }

  if (current) {
    return (
      <Card className="border-info/30 bg-info-soft/50">
        <CardContent className="flex flex-wrap items-center gap-4">
          <span className="bg-info text-primary-foreground flex size-12 items-center justify-center rounded-full">
            <Stethoscope className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-info text-sm font-medium">Consultation en cours</p>
            <p className="text-xl font-semibold">{current.patientName}</p>
            <p className="text-muted-foreground text-sm">
              depuis {formatMinutes(minutesBetween(current.startedAt, now))}
              {mine.length > 0
                ? ` · ${mine.length} patient${mine.length > 1 ? "s" : ""} vous attend${mine.length > 1 ? "ent" : ""}`
                : ""}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="lg">
              <Link href={`${patientBasePath}/${current.patientId}`}>
                <FileText aria-hidden />
                Ouvrir la fiche
              </Link>
            </Button>
            <Button
              size="lg"
              disabled={pending}
              onClick={() => run(() => finishConsultationAction(current.appointmentId))}
            >
              <CheckCheck aria-hidden />
              Terminer la consultation
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-wrap items-center gap-4">
        <span className="bg-secondary text-secondary-foreground flex size-12 items-center justify-center rounded-full">
          <Users className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          {next ? (
            <>
              <p className="text-muted-foreground text-sm font-medium">
                {mine.length} patient{mine.length > 1 ? "s" : ""} vous attend
                {mine.length > 1 ? "ent" : ""}
              </p>
              <p className="text-xl font-semibold">Prochain : {next.patientName}</p>
              <p className="text-muted-foreground text-sm">
                en salle d&apos;attente depuis {formatMinutes(minutesBetween(next.arrivedAt, now))}{" "}
                · {next.motive}
              </p>
            </>
          ) : (
            <>
              <p className="text-xl font-semibold">Aucun patient ne vous attend</p>
              <p className="text-muted-foreground text-sm">
                Le tableau se met à jour automatiquement dès qu&apos;un patient arrive.
              </p>
            </>
          )}
        </div>
        <Button
          size="lg"
          disabled={!next || pending}
          onClick={() =>
            run(
              () => callNextPatientAction(),
              (called) => {
                if (called) router.push(`${patientBasePath}/${called.patientId}`);
              },
            )
          }
        >
          <Megaphone aria-hidden />
          Appeler le patient suivant
        </Button>
      </CardContent>
    </Card>
  );
}
