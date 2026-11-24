"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Ban,
  CalendarX2,
  CheckCheck,
  DoorOpen,
  EllipsisVertical,
  Megaphone,
  Search,
  Undo2,
  UserX,
  Phone,
} from "lucide-react";
import { ConnectionNotice } from "@/components/connection-notice";
import { AppointmentStatusBadge, InstituteBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { AppointmentStatus } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-action";
import { APPOINTMENT_STATUS_LABELS } from "@/lib/labels";
import { formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  callPatientAction,
  cancelAppointmentAction,
  checkInAction,
  finishConsultationAction,
  markNoShowAction,
  undoCheckInAction,
} from "@/modules/appointments/actions";
import type { AgendaItem } from "@/modules/appointments/agenda";

const ALL = "all";

async function fetchAgenda(date: string): Promise<AgendaItem[]> {
  const response = await fetch(`/api/agenda?date=${date}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()).items;
}

type Props = {
  date: string;
  isToday: boolean;
  doctors: { id: string; name: string }[];
  patientBasePath: string;
};

export function AgendaBoard({ date, isToday, doctors, patientBasePath }: Props) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["agenda", date],
    queryFn: () => fetchAgenda(date),
    refetchInterval: isToday ? 5_000 : false,
  });
  const [doctorId, setDoctorId] = useState(ALL);
  const [query, setQuery] = useState("");
  const { pending, run } = useServerAction();

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (item) =>
        (doctorId === ALL || item.doctor.id === doctorId) &&
        (!q || `${item.patient.firstName} ${item.patient.lastName}`.toLowerCase().includes(q)),
    );
  }, [data, doctorId, query]);

  const counts = useMemo(() => {
    const result: Partial<Record<AppointmentStatus, number>> = {};
    for (const item of items) result[item.status] = (result[item.status] ?? 0) + 1;
    return result;
  }, [items]);

  return (
    <div className="bg-card space-y-4 rounded-xl border p-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-48 flex-1">
          <Search
            className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un patient"
            aria-label="Rechercher un patient dans l'agenda"
            className="pl-8"
          />
        </div>
        <Select value={doctorId} onValueChange={setDoctorId}>
          <SelectTrigger className="w-56" aria-label="Filtrer par soignant">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tous les soignants</SelectItem>
            {doctors.map((doctor) => (
              <SelectItem key={doctor.id} value={doctor.id}>
                {doctor.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <ul className="flex flex-wrap gap-2 text-xs" aria-label="Résumé de la journée">
        <li className="bg-muted rounded-md px-2 py-1">{items.length} rendez-vous</li>
        {(Object.keys(APPOINTMENT_STATUS_LABELS) as AppointmentStatus[])
          .filter((status) => counts[status])
          .map((status) => (
            <li key={status} className="bg-muted rounded-md px-2 py-1">
              {APPOINTMENT_STATUS_LABELS[status]} : {counts[status]}
            </li>
          ))}
      </ul>

      {isError ? <ConnectionNotice what="l'agenda" /> : null}

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-16">Heure</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Soignant</TableHead>
              <TableHead className="hidden xl:table-cell">Motif</TableHead>
              <TableHead>Statut</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground py-8 text-center">
                  Chargement de l&apos;agenda…
                </TableCell>
              </TableRow>
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center">
                  <CalendarX2 className="text-muted-foreground mx-auto mb-2 size-6" aria-hidden />
                  <span className="text-muted-foreground">
                    Aucun rendez-vous pour cette sélection.
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              items.map((item) => {
                const name = `${item.patient.firstName} ${item.patient.lastName}`;
                const muted = item.status === "CANCELLED" || item.status === "NO_SHOW";
                return (
                  <TableRow key={item.id} className={cn(muted && "opacity-60")}>
                    <TableCell className="font-medium tabular-nums">
                      {formatTime(item.startsAt)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`${patientBasePath}/${item.patient.id}`}
                          className="font-medium hover:underline"
                        >
                          {name}
                        </Link>
                        <InstituteBadge institute={item.patient.institute} />
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{item.doctor.name}</TableCell>
                    <TableCell className="text-muted-foreground hidden xl:table-cell">
                      {item.motive}
                      {item.mode === "TELEPHONE" ? (
                        <span className="text-foreground ml-1.5 inline-flex items-center gap-1 text-xs">
                          <Phone className="size-3.5" aria-hidden />
                          téléphone
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-0.5">
                        <AppointmentStatusBadge status={item.status} />
                        {item.status === "ARRIVED" && item.arrivedAt ? (
                          <span className="text-muted-foreground text-xs">
                            arrivé à {formatTime(item.arrivedAt)}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {item.status === "SCHEDULED" && isToday ? (
                          <Button
                            size="sm"
                            disabled={pending}
                            onClick={() => run(() => checkInAction(item.id))}
                            aria-label={`Patient arrivé : ${name}`}
                          >
                            <DoorOpen aria-hidden />
                            Patient arrivé
                          </Button>
                        ) : null}
                        <RowMenu item={item} name={name} isToday={isToday} run={run} />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function RowMenu({
  item,
  name,
  isToday,
  run,
}: {
  item: AgendaItem;
  name: string;
  isToday: boolean;
  run: ReturnType<typeof useServerAction>["run"];
}) {
  const entries: { label: string; icon: typeof Ban; onSelect: () => void; danger?: boolean }[] = [];
  if (item.status === "ARRIVED") {
    entries.push({
      label: "Appeler maintenant",
      icon: Megaphone,
      onSelect: () => run(() => callPatientAction(item.id)),
    });
    entries.push({
      label: "Annuler l'arrivée",
      icon: Undo2,
      onSelect: () => run(() => undoCheckInAction(item.id)),
    });
  }
  if (item.status === "IN_CONSULTATION") {
    entries.push({
      label: "Terminer la consultation",
      icon: CheckCheck,
      onSelect: () => run(() => finishConsultationAction(item.id)),
    });
  }
  if (item.status === "SCHEDULED" && isToday) {
    entries.push({
      label: "Marquer absent",
      icon: UserX,
      onSelect: () => run(() => markNoShowAction(item.id)),
    });
  }
  if (item.status === "SCHEDULED" || item.status === "ARRIVED") {
    entries.push({
      label: "Annuler le rendez-vous",
      icon: Ban,
      danger: true,
      onSelect: () => run(() => cancelAppointmentAction(item.id)),
    });
  }
  if (entries.length === 0) return <span className="inline-block size-8" aria-hidden />;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`Autres actions pour ${name}`}>
          <EllipsisVertical aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {entries.map((entry, index) => (
          <Fragment key={entry.label}>
            {entry.danger && index > 0 ? <DropdownMenuSeparator /> : null}
            <DropdownMenuItem
              onSelect={entry.onSelect}
              variant={entry.danger ? "destructive" : "default"}
            >
              <entry.icon aria-hidden />
              {entry.label}
            </DropdownMenuItem>
          </Fragment>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
