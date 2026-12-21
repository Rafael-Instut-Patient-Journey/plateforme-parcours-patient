"use client";

import { useTranslation } from "react-i18next";
import { useParams } from "next/navigation";

import { useCareTeam } from "../../../api/care_team";
import type { Schemas } from "../../../api/core/client";
import { usePatient } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { AppointmentsSection } from "../../../components/patient/AppointmentsSection";
import { CareTeamSection } from "../../../components/patient/CareTeamSection";
import { formatDate } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { PatientBookingDialog } from "../board/BookingDialog";
import { WaitlistSection } from "../waitlist/WaitlistSection";
import { CallsSection } from "./CallsSection";
import { CharterSection } from "./CharterSection";
import { PatientDetailsSection } from "./PatientDetailsSection";

/**
 * What reception needs about a patient. The appointments, the waiting list and the calls (the
 * daily work) come first; contact details, charter and team sit beside them. Every form opens
 * from its button, so the page shows where things stand at a glance.
 */
export function ReceptionPatientPage() {
  const { t } = useTranslation();
  // The patient's name stays out of the browser's history.
  usePageTitle(t("receptionPatient.documentTitle"));
  const { patientId = "" } = useParams<{ patientId: string }>();
  const patient = usePatient(patientId);

  return (
    <QueryState query={patient}>
      {(record) => {
        const name = `${record.first_name} ${record.last_name}`;
        return (
          <div className="flex flex-col gap-6">
            <Header patient={record} name={name} />
            <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
              <div className="flex min-w-0 flex-col gap-5">
                <AppointmentsSection
                  patientId={record.id}
                  title={t("receptionPatient.upcoming")}
                  // The page's main button books.
                  booking={false}
                />
                <div className="divide-y divide-border rounded-card border border-border bg-card px-5 shadow-card *:py-5 md:px-6">
                  <WaitlistSection patientId={record.id} />
                  <CallsSection patientId={record.id} patientName={name} />
                </div>
              </div>
              <aside className="flex min-w-0 flex-col gap-5">
                <PatientDetailsSection patient={record} />
                <CharterSection patientId={record.id} />
                <CareTeamSection patientId={record.id} />
              </aside>
            </div>
          </div>
        );
      }}
    </QueryState>
  );
}

function Header({ patient, name }: { patient: Schemas["PatientAdministrative"]; name: string }) {
  const { t } = useTranslation();
  const coordinator = useCareTeam(patient.id).data?.find((member) => member.role === "coordinator");
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-[clamp(25px,2.6vw,34px)] leading-tight font-semibold tracking-tight wrap-anywhere">
          {name}
        </h1>
        <p className="text-muted-foreground">
          <span className="inline-block first-letter:uppercase">
            {t("receptionPatient.born", { date: formatDate(patient.birth_date) })}
          </span>
          {coordinator && ` · ${t("receptionPatient.followedBy", { name: coordinator.full_name })}`}
        </p>
      </div>
      <PatientBookingDialog patientId={patient.id} name={name} />
    </header>
  );
}
