"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePermissions } from "../../../api/identity_access";
import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { TextField } from "../../../components/forms/TextField";
import { useDebouncedValue } from "../../../lib/hooks/useDebouncedValue";
import { PatientDirectory } from "../../../components/patient/PatientDirectory";
import { PageHeader } from "../../../components/layout/PageHeader";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { paths } from "@/lib/paths";

export function PatientsPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [unassigned, setUnassigned] = useState(false);
  const patients = usePatients(useDebouncedValue(search), unassigned);
  const canTakeOn = usePermissions().takeOnPatients;

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={unassigned ? t("proPatients.titleUnassigned") : t("proPatients.titleMine")} />

      <div className="mb-5 flex flex-wrap items-end gap-4">
        {canTakeOn && (
          <Segmented
            aria-label={t("proPatients.whichPatients")}
            value={unassigned ? "unassigned" : "mine"}
            onValueChange={(value) => setUnassigned(value === "unassigned")}
          >
            <SegmentedItem value="mine">{t("proPatients.mine")}</SegmentedItem>
            <SegmentedItem value="unassigned">{t("proPatients.unassigned")}</SegmentedItem>
          </Segmented>
        )}
        <div className="w-full max-w-md min-w-0 flex-1 sm:w-auto sm:min-w-60">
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
