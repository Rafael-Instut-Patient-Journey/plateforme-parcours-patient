import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";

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
    <div className="rf-directory">
      {patients.map((patient) => (
        <Link key={patient.id} to={patientPath(patient.id)} className="rf-directory__row">
          <span className="rf-avatar rf-avatar--lg" aria-hidden="true">
            {`${patient.first_name[0] ?? ""}${patient.last_name[0] ?? ""}`.toUpperCase()}
          </span>
          <span className="rf-directory__identity">
            <strong>
              {patient.first_name} {patient.last_name}
            </strong>
            <span className="rf-muted">{t("proPatients.bornOn", { date: formatDate(patient.birth_date) })}</span>
          </span>
          {showPhone && patient.phone && (
            <span className="rf-muted rf-directory__phone">{formatPhone(patient.phone)}</span>
          )}
          <ChevronRight size={18} strokeWidth={1.7} aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}
