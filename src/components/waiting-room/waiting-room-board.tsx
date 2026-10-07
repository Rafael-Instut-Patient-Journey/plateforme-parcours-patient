"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Armchair,
  CheckCheck,
  Clock,
  EllipsisVertical,
  Megaphone,
  Stethoscope,
  UserRoundCog,
  Undo2,
  WifiOff,
} from "lucide-react";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useServerAction } from "@/hooks/use-action";
import { useNow } from "@/hooks/use-now";
import { formatMinutes, formatTime, minutesBetween } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  callPatientAction,
  finishConsultationAction,
  reassignDoctorAction,
  undoCheckInAction,
} from "@/modules/appointments/actions";
import type { WaitingRoomView } from "@/modules/waiting-room/types";

export const WAITING_ROOM_QUERY_KEY = ["waiting-room"] as const;
const POLL_MS = 4_000;

async function fetchWaitingRoom(): Promise<WaitingRoomView> {
  const response = await fetch("/api/waiting-room", { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

export function useWaitingRoom() {
  return useQuery({
    queryKey: WAITING_ROOM_QUERY_KEY,
    queryFn: fetchWaitingRoom,
    refetchInterval: POLL_MS,
    refetchIntervalInBackground: true,
  });
}

function waitTone(minutes: number) {
  if (minutes >= 30) return "bg-destructive/10 text-destructive";
  if (minutes >= 15) return "bg-warning-soft text-warning";
  return "bg-success-soft text-success";
}

/** Remembers which entries were already displayed, to highlight new arrivals. */
function useNewArrivals(ids: string[] | undefined) {
  const seen = useRef<Set<string> | null>(null);
  const [fresh, setFresh] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!ids) return;
    if (seen.current === null) {
      seen.current = new Set(ids);
      return;
    }
    const added = ids.filter((id) => !seen.current!.has(id));
    ids.forEach((id) => seen.current!.add(id));
    if (added.length === 0) return;
    setFresh((prev) => new Set([...prev, ...added]));
    const timer = setTimeout(
      () => setFresh((prev) => new Set([...prev].filter((id) => !added.includes(id)))),
      8_000,
    );
    return () => clearTimeout(timer);
  }, [ids]);

  return fresh;
}

type Props = {
  /** Secretariat: undo check-in and reassignment. */
  manage?: boolean;
  doctors?: { id: string; name: string }[];
  patientBasePath: string;
  compact?: boolean;
  title?: string;
};

export function WaitingRoomBoard({
  manage = false,
  doctors = [],
  patientBasePath,
  compact = false,
  title = "Salle d'attente",
}: Props) {
  const { data, isError, dataUpdatedAt } = useWaitingRoom();
  const now = useNow(15_000);
  const { pending, run } = useServerAction();
  const fresh = useNewArrivals(data?.waiting.map((w) => w.appointmentId));

  return (
    <Card className="gap-4" aria-busy={!data}>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <Armchair className="text-primary size-5" aria-hidden />
          {title}
        </CardTitle>
        <span className="text-muted-foreground flex items-center gap-2 text-xs" aria-live="off">
          <span className="relative flex size-2">
            <span className="bg-success absolute inline-flex size-full animate-ping rounded-full opacity-60" />
            <span className="bg-success relative inline-flex size-2 rounded-full" />
          </span>
          En direct
          {dataUpdatedAt ? ` · ${formatTime(dataUpdatedAt)}` : null}
        </span>
      </CardHeader>

      <CardContent className="space-y-5">
        {isError ? (
          <p className="bg-warning-soft text-warning flex items-center gap-2 rounded-lg px-3 py-2 text-sm">
            <WifiOff className="size-4" aria-hidden />
            Connexion interrompue, nouvelle tentative en cours…
          </p>
        ) : null}

        {data && !compact ? (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="En attente" value={String(data.stats.waitingCount)} />
            <Stat label="En consultation" value={String(data.stats.inConsultationCount)} />
            <Stat
              label="Attente moyenne aujourd'hui"
              value={
                data.stats.averageWaitTodayMinutes === null
                  ? "—"
                  : formatMinutes(data.stats.averageWaitTodayMinutes)
              }
            />
            <Stat label="Patients vus aujourd'hui" value={String(data.stats.seenToday)} />
          </dl>
        ) : null}

        <section aria-labelledby="waiting-title" className="space-y-2">
          <h3 id="waiting-title" className="text-muted-foreground text-xs font-medium uppercase">
            En attente {data ? `(${data.waiting.length})` : null}
          </h3>
          {!data ? (
            <div className="bg-muted h-16 animate-pulse rounded-lg" />
          ) : data.waiting.length === 0 ? (
            <p className="text-muted-foreground rounded-lg border border-dashed px-3 py-4 text-center text-sm">
              Personne en salle d&apos;attente pour le moment.
            </p>
          ) : (
            <ol className="space-y-2" aria-live="polite">
              {data.waiting.map((entry, index) => {
                const waited = minutesBetween(entry.arrivedAt, now);
                const linkable = manage || entry.canCall;
                return (
                  <li
                    key={entry.appointmentId}
                    className={cn(
                      "bg-card flex flex-wrap items-center gap-3 rounded-lg border p-3 transition-colors",
                      fresh.has(entry.appointmentId) &&
                        "animate-in fade-in slide-in-from-top-2 border-primary/50 bg-secondary/60 duration-500",
                    )}
                  >
                    <span
                      className="bg-secondary text-secondary-foreground flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
                      aria-label={`Position ${index + 1}`}
                    >
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        {linkable ? (
                          <Link
                            href={`${patientBasePath}/${entry.patientId}`}
                            className="hover:underline"
                          >
                            {entry.patientName}
                          </Link>
                        ) : (
                          entry.patientName
                        )}
                        {compact ? null : <InstituteBadge institute={entry.institute} />}
                      </p>
                      <p className="text-muted-foreground truncate text-sm">
                        {entry.doctorName} · {entry.motive}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="secondary"
                        className={cn("rounded-md tabular-nums", waitTone(waited))}
                        title={`Arrivé à ${formatTime(entry.arrivedAt)}`}
                      >
                        <Clock aria-hidden />
                        {formatMinutes(waited)}
                      </Badge>
                      {entry.canCall ? (
                        <Button
                          size="sm"
                          disabled={pending}
                          onClick={() => run(() => callPatientAction(entry.appointmentId))}
                          aria-label={`Appeler ${entry.patientName}`}
                        >
                          <Megaphone aria-hidden />
                          Appeler
                        </Button>
                      ) : null}
                      {manage ? (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label={`Autres actions pour ${entry.patientName}`}
                            >
                              <EllipsisVertical aria-hidden />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>{entry.patientName}</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuSub>
                              <DropdownMenuSubTrigger>
                                <UserRoundCog aria-hidden />
                                Réaffecter à…
                              </DropdownMenuSubTrigger>
                              <DropdownMenuSubContent>
                                {doctors
                                  .filter((d) => d.id !== entry.doctorId)
                                  .map((doctor) => (
                                    <DropdownMenuItem
                                      key={doctor.id}
                                      onSelect={() =>
                                        run(() =>
                                          reassignDoctorAction(entry.appointmentId, doctor.id),
                                        )
                                      }
                                    >
                                      {doctor.name}
                                    </DropdownMenuItem>
                                  ))}
                              </DropdownMenuSubContent>
                            </DropdownMenuSub>
                            <DropdownMenuItem
                              onSelect={() => run(() => undoCheckInAction(entry.appointmentId))}
                            >
                              <Undo2 aria-hidden />
                              Annuler l&apos;arrivée
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <section aria-labelledby="consult-title" className="space-y-2">
          <h3 id="consult-title" className="text-muted-foreground text-xs font-medium uppercase">
            En consultation {data ? `(${data.inConsultation.length})` : null}
          </h3>
          {data && data.inConsultation.length === 0 ? (
            <p className="text-muted-foreground text-sm">Aucune consultation en cours.</p>
          ) : (
            <ul className="space-y-2">
              {data?.inConsultation.map((entry) => (
                <li
                  key={entry.appointmentId}
                  className="bg-info-soft/60 flex flex-wrap items-center gap-3 rounded-lg p-3"
                >
                  <Stethoscope className="text-info size-5 shrink-0" aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{entry.patientName}</p>
                    <p className="text-muted-foreground text-sm">
                      {entry.doctorName} · depuis{" "}
                      {formatMinutes(minutesBetween(entry.startedAt, now))}
                    </p>
                  </div>
                  {entry.canFinish ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={pending}
                      onClick={() => run(() => finishConsultationAction(entry.appointmentId))}
                      aria-label={`Terminer la consultation de ${entry.patientName}`}
                    >
                      <CheckCheck aria-hidden />
                      Terminer
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-muted/60 rounded-lg px-3 py-2">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
