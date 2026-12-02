import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";

import type { Schemas } from "../../api/core/client";
import { formatDate, formatPhone } from "../../lib/format";

type Props = {
  patients: Schemas["PatientAdministrative"][];
  patientPath: (id: string) => string;
  showPhone?: boolean;
};

export function PatientDirectory({ patients, patientPath, showPhone = false }: Props) {
  const { t } = useTranslation();
  return (
    <div className="grid divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">
      {patients.map((patient) => (
        <Link
          key={patient.id}
          href={patientPath(patient.id)}
          className="flex min-h-15 flex-wrap items-center gap-3 p-3 text-foreground no-underline transition-colors hover:bg-accent sm:flex-nowrap sm:gap-4 sm:px-5 sm:py-4"
        >
          <Avatar className="size-11" aria-hidden="true">
            <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">
              {`${patient.first_name[0] ?? ""}${patient.last_name[0] ?? ""}`.toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <span className="grid min-w-0 flex-1 basis-1/2 gap-1">
            <strong className="font-semibold break-words">
              {patient.first_name} {patient.last_name}
            </strong>
            <span className="text-sm text-muted-foreground">
              {t("proPatients.bornOn", { date: formatDate(patient.birth_date) })}
            </span>
          </span>
          {showPhone && patient.phone && (
            <span className="text-sm text-muted-foreground tabular-nums">{formatPhone(patient.phone)}</span>
          )}
          <ChevronRight className="shrink-0 text-muted-foreground" size={18} strokeWidth={1.7} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}
