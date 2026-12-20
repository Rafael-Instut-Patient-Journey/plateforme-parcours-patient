"use client";

import { useTranslation } from "react-i18next";
import { useParams } from "next/navigation";

import { usePatient } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { PageHeader } from "../../../components/layout/PageHeader";
import { AppointmentsSection } from "../../../components/patient/AppointmentsSection";
import { CareTeamSection } from "../../../components/patient/CareTeamSection";
import { CallsSection } from "./CallsSection";
import { CharterSection } from "./CharterSection";
import { PatientDetailsSection } from "./PatientDetailsSection";
import { WaitlistSection } from "../waitlist/WaitlistSection";

/** What reception needs about a patient: contact details, who follows them, appointments, the
 * waiting list and the calls made to them. */
export function ReceptionPatientPage() {
  const { t } = useTranslation();
  const { patientId = "" } = useParams<{ patientId: string }>();
  const patient = usePatient(patientId);

  return (
    <QueryState query={patient}>
      {(record) => (
        <>
          <PageHeader
            title={`${record.first_name} ${record.last_name}`}
            documentTitle={t("receptionPatient.documentTitle")}
          />
          <div className="mb-8 grid gap-5 md:grid-cols-2">
            <PatientDetailsSection patient={record} />
            <CareTeamSection patientId={record.id} />
          </div>
          <CharterSection patientId={record.id} />
          <AppointmentsSection patientId={record.id} />
          <WaitlistSection patientId={record.id} />
          <div className="mt-8">
            <CallsSection patientId={record.id} patientName={`${record.first_name} ${record.last_name}`} />
          </div>
        </>
      )}
    </QueryState>
  );
}

// React Router loads a lazy route's component from this export.
