"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CalendarClock, Phone, UserX } from "lucide-react";
import { ConnectionNotice } from "@/components/connection-notice";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { useServerAction } from "@/hooks/use-action";
import { useNow } from "@/hooks/use-now";
import { markNoShowAction } from "@/modules/appointments/actions";
import { AppointmentStatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgendaItem } from "@/modules/appointments/agenda";

async function fetchToday(doctorId?: string): Promise<AgendaItem[]> {
  const query = doctorId ? `?doctorId=${encodeURIComponent(doctorId)}` : "";
  const response = await fetch(`/api/agenda${query}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()).items;
}

/**
 * The practitioner's own appointments today (the API only returns a soignant's
 * own; a coordinator passes their id to filter the shared agenda).
 */
export function DoctorDayList({
  doctorId,
  patientBasePath = "/soignant/patients",
}: {
  doctorId?: string;
  patientBasePath?: string;
}) {
  const now = useNow(60_000);
  const { pending, run } = useServerAction();
  const { data, isError } = useQuery({
    queryKey: ["agenda", "doctor-today", doctorId ?? "own"],
    queryFn: () => fetchToday(doctorId),
    refetchInterval: 5_000,
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <CalendarClock className="text-primary size-5" aria-hidden />
          Mes patients du jour
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isError ? <ConnectionNotice what="vos rendez-vous" /> : null}
        {!data ? (
          <div className="bg-muted h-24 animate-pulse rounded-lg" />
        ) : data.length === 0 ? (
          <EmptyState compact icon={CalendarCheck} title="Aucun rendez-vous aujourd'hui" />
        ) : (
          <ul className="divide-y">
            {data.map((item) => (
              <li
                key={item.id}
                className={cn(
                  "flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5",
                  (item.status === "CANCELLED" || item.status === "NO_SHOW") && "opacity-60",
                )}
              >
                <span className="w-12 font-medium tabular-nums">{formatTime(item.startsAt)}</span>
                <div className="min-w-0 flex-1">
                  <Link
                    href={`${patientBasePath}/${item.patient.id}`}
                    className="font-medium hover:underline"
                  >
                    {item.patient.firstName} {item.patient.lastName}
                  </Link>
                  <p className="text-muted-foreground flex items-center gap-1 truncate text-xs">
                    {item.mode === "TELEPHONE" ? (
                      <Phone className="size-3.5 shrink-0" aria-label="Par téléphone" />
                    ) : null}
                    {item.motive}
                  </p>
                </div>
                {item.status === "SCHEDULED" && new Date(item.startsAt) < now ? (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={pending}
                    aria-label={`Marquer ${item.patient.firstName} ${item.patient.lastName} absent`}
                    onClick={() => run(() => markNoShowAction(item.id))}
                  >
                    <UserX aria-hidden />
                    Absent
                  </Button>
                ) : null}
                <AppointmentStatusBadge status={item.status} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
