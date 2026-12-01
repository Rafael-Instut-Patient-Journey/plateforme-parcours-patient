import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { TextField } from "../../../components/forms/TextField";
import { useDebouncedValue } from "../../../lib/hooks/useDebouncedValue";
import { PatientDirectory } from "../../../components/patient/PatientDirectory";
import { PageHeader } from "../../../components/layout/PageHeader";
import { RegisterPatientForm } from "./RegisterPatientForm";
import { paths } from "../../../app/paths";

export function ReceptionPatientsPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const patients = usePatients(useDebouncedValue(search));

  return (
    <div className="rf-directory-page">
      <PageHeader title={t("receptionPatients.title")} />

      {/* Formulaire d'enregistrement dans un accordéon */}
      <details className="rf-disclosure rf-section" style={{ marginBottom: "var(--space-6)" }}>
        <summary>{t("receptionPatients.register")}</summary>
        <div className="rf-disclosure__body">
          <RegisterPatientForm />
        </div>
      </details>

      <div className="rf-toolbar rf-directory-toolbar">
        <div className="rf-directory-search">
          <TextField
            label={t("receptionPatients.search")}
            hint={t("receptionPatients.searchHint")}
            type="search"
            autoComplete="off"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      <QueryState
        query={patients}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: search ? t("receptionPatients.noMatch") : t("receptionPatients.none"),
        }}
      >
        {(list) => <PatientDirectory patients={list} patientPath={paths.reception.patient} showPhone />}
      </QueryState>
    </div>
  );
}

export { ReceptionPatientsPage as Component };
