import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePermissions } from "../../../api/identity_access";
import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { TextField } from "../../../components/forms/TextField";
import { useDebouncedValue } from "../../../lib/hooks/useDebouncedValue";
import { PatientDirectory } from "../../../components/patient/PatientDirectory";
import { PageHeader } from "../../../components/layout/PageHeader";
import { paths } from "../../../app/paths";

export function PatientsPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [unassigned, setUnassigned] = useState(false);
  const patients = usePatients(useDebouncedValue(search), unassigned);
  const canTakeOn = usePermissions().takeOnPatients;

  return (
    <div className="rf-directory-page">
      <PageHeader title={unassigned ? t("proPatients.titleUnassigned") : t("proPatients.titleMine")} />

      <div className="rf-toolbar rf-directory-toolbar">
        {canTakeOn && (
          <div className="rf-segmented" role="group" aria-label={t("proPatients.whichPatients")}>
            <button type="button" aria-pressed={!unassigned} onClick={() => setUnassigned(false)}>
              {t("proPatients.mine")}
            </button>
            <button type="button" aria-pressed={unassigned} onClick={() => setUnassigned(true)}>
              {t("proPatients.unassigned")}
            </button>
          </div>
        )}
        <div className="rf-directory-search">
          <TextField
            label={t("proPatients.search")}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            autoComplete="off"
          />
        </div>
      </div>

      <QueryState
        query={patients}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: search
            ? t("proPatients.noMatch")
            : unassigned
              ? t("proPatients.allAssigned")
              : t("proPatients.noneActive"),
        }}
      >
        {(list) => <PatientDirectory patients={list} patientPath={paths.pro.patient} />}
      </QueryState>
    </div>
  );
}

export { PatientsPage as Component };
