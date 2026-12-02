"use client";

import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { TextField } from "../../../components/forms/TextField";
import { useDebouncedValue } from "../../../lib/hooks/useDebouncedValue";
import { PatientDirectory } from "../../../components/patient/PatientDirectory";
import { PageHeader } from "../../../components/layout/PageHeader";
import { RegisterPatientForm } from "./RegisterPatientForm";
import { paths } from "@/lib/paths";

export function ReceptionPatientsPage() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const patients = usePatients(useDebouncedValue(search));

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title={t("receptionPatients.title")} />

      {/* The registration form folds away: searching the directory comes first. */}
      <details className="group/register mb-6 rounded-card border border-border bg-card shadow-card open:border-border-strong">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          {t("receptionPatients.register")}
          <ChevronDown
            className="text-primary transition-transform group-open/register:rotate-180"
            size={20}
            strokeWidth={1.75}
            aria-hidden="true"
          />
        </summary>
        <div className="px-5 pb-5">
          <RegisterPatientForm />
        </div>
      </details>

      <div className="mb-5 flex flex-wrap items-end gap-4">
        <div className="min-w-60 max-w-md flex-1">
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
