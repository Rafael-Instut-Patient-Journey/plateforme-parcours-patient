import { useTranslation } from "react-i18next";

import { cn } from "cn";

import type { Schemas } from "../../../api/core/client";
import { formatPhone } from "../../../lib/format";

const DT = "text-sm font-medium text-muted-foreground";
const DD = "mb-3 font-semibold break-words last:mb-0";

/** How to reach the patient and, inside their care team, the summary written at registration. */
export function FileDetails({ patient }: { patient: Schemas["PatientAdministrative"] | Schemas["PatientDetail"] }) {
  const { t } = useTranslation();
  const summary = "medical_summary" in patient ? patient.medical_summary : null;
  return (
    <section
      className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      aria-labelledby="info-title"
    >
      <h2 id="info-title" className="text-lg font-semibold tracking-tight">
        {t("patientFile.info")}
      </h2>
      <dl>
        <dt className={DT}>{t("patientFile.email")}</dt>
        <dd className={DD}>{patient.email ?? "—"}</dd>
        <dt className={DT}>{t("patientFile.phone")}</dt>
        <dd className={cn(DD, "tabular-nums")}>{patient.phone ? formatPhone(patient.phone) : "—"}</dd>
        {summary && (
          <>
            <dt className={DT}>{t("patientFile.medicalSummary")}</dt>
            <dd className={DD}>{summary}</dd>
          </>
        )}
      </dl>
    </section>
  );
}
