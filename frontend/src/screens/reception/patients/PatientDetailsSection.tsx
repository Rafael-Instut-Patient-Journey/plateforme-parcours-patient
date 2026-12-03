import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ApiError, type Schemas } from "../../../api/core/client";
import { useUpdatePatient } from "../../../api/patients";
import { Button } from "../../../components/forms/Button";
import { TextField } from "../../../components/forms/TextField";
import { FieldError } from "@/components/ui/field";
import { formatDate, formatPhone } from "../../../lib/format";
import { instituteToday } from "../../../lib/time";

type Patient = Schemas["PatientAdministrative"];

const TERM = "text-sm font-medium text-muted-foreground";
const VALUE = "mb-3 font-semibold break-words";

/** Contact details, correctable in place: a typo or a new number no longer waits on paper. */
export function PatientDetailsSection({ patient }: { patient: Patient }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      aria-labelledby="info-title"
    >
      <h2 id="info-title" className="text-lg font-semibold tracking-tight">
        {t("patientDetails.title")}
      </h2>
      {editing ? (
        <DetailsForm patient={patient} onDone={() => setEditing(false)} />
      ) : (
        <>
          <dl className="flex flex-col">
            <dt className={TERM}>{t("patientForm.birthDate")}</dt>
            <dd className={VALUE}>{formatDate(patient.birth_date)}</dd>
            <dt className={TERM}>{t("patientForm.email")}</dt>
            <dd className={VALUE}>{patient.email ?? "—"}</dd>
            <dt className={TERM}>{t("patientForm.phone")}</dt>
            <dd className={`${VALUE} tabular-nums`}>
              {patient.phone ? (
                // Reception calls from here: a tap on a phone dials.
                <a
                  className="rounded-sm text-primary underline decoration-primary/40 underline-offset-4 hover:decoration-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  href={`tel:${patient.phone}`}
                >
                  {formatPhone(patient.phone)}
                </a>
              ) : (
                "—"
              )}
            </dd>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {t("patientDetails.edit")}
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function DetailsForm({ patient, onDone }: { patient: Patient; onDone: () => void }) {
  const { t } = useTranslation();
  const update = useUpdatePatient(patient.id);
  const [fields, setFields] = useState({
    first_name: patient.first_name,
    last_name: patient.last_name,
    birth_date: patient.birth_date,
    email: patient.email ?? "",
    phone: patient.phone ?? "",
  });
  const set = (name: keyof typeof fields, value: string) => setFields({ ...fields, [name]: value });

  function submit(event: FormEvent) {
    event.preventDefault();
    // An emptied email or phone is cleared on purpose, so it's sent as null.
    update.mutate({ ...fields, email: fields.email || null, phone: fields.phone || null }, { onSuccess: onDone });
  }

  return (
    <form className="flex flex-col items-start gap-5" onSubmit={submit} aria-label={t("patientDetails.edit")}>
      <div className="flex w-full flex-wrap gap-4">
        <TextField
          className="flex-1 basis-36"
          label={t("patientForm.firstName")}
          required
          autoComplete="off"
          value={fields.first_name}
          onChange={(e) => set("first_name", e.target.value)}
        />
        <TextField
          className="flex-1 basis-36"
          label={t("patientForm.lastName")}
          required
          autoComplete="off"
          value={fields.last_name}
          onChange={(e) => set("last_name", e.target.value)}
        />
      </div>
      <TextField
        className="sm:max-w-xs"
        label={t("patientForm.birthDate")}
        type="date"
        required
        min="1900-01-01"
        max={instituteToday()}
        value={fields.birth_date}
        onChange={(e) => set("birth_date", e.target.value)}
      />
      <TextField
        label={t("patientForm.email")}
        type="email"
        autoComplete="off"
        value={fields.email}
        onChange={(e) => set("email", e.target.value)}
      />
      <TextField
        label={t("patientForm.phone")}
        type="tel"
        autoComplete="off"
        hint={t("patientForm.phoneHint")}
        value={fields.phone}
        onChange={(e) => set("phone", e.target.value)}
      />
      {update.isError && (
        <FieldError>
          {update.error instanceof ApiError && update.error.status === 422
            ? t("patientDetails.invalid")
            : t("patientDetails.failed")}
        </FieldError>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={update.isPending}>
          {t("common.save")}
        </Button>
        <Button variant="secondary" onClick={onDone} disabled={update.isPending}>
          {t("common.back")}
        </Button>
      </div>
    </form>
  );
}
