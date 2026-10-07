"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CalendarClock } from "lucide-react";
import { AppointmentStatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { AgendaItem } from "@/modules/appointments/agenda";

async function fetchToday(): Promise<AgendaItem[]> {
  const response = await fetch("/api/agenda", { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()).items;
}

/** The doctor's own appointments today (the API only returns theirs). */
export function DoctorDayList() {
  const { data } = useQuery({
    queryKey: ["agenda", "doctor-today"],
    queryFn: fetchToday,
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
      <CardContent>
        {!data ? (
          <div className="bg-muted h-24 animate-pulse rounded-lg" />
        ) : data.length === 0 ? (
          <p className="text-muted-foreground text-sm">Aucun rendez-vous aujourd&apos;hui.</p>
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
                    href={`/medecin/patients/${item.patient.id}`}
                    className="font-medium hover:underline"
                  >
                    {item.patient.firstName} {item.patient.lastName}
                  </Link>
                  <p className="text-muted-foreground truncate text-xs">{item.motive}</p>
                </div>
                <AppointmentStatusBadge status={item.status} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
