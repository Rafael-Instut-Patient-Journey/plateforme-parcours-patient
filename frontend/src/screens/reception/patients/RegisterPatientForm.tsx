import { useState, type FormEvent } from "react";
import { Trans, useTranslation } from "react-i18next";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ApiError } from "../../../api/core/client";
import { usePatients, useRegisterPatient } from "../../../api/patients";
import { Button } from "../../../components/forms/Button";
import { TextField } from "../../../components/forms/TextField";
import { FieldError } from "@/components/ui/field";
import { formatDate } from "../../../lib/format";
import { instituteToday } from "../../../lib/time";
import { paths } from "@/lib/paths";

const EMPTY = { first_name: "", last_name: "", birth_date: "", email: "", phone: "" };
type Fields = typeof EMPTY;

export function RegisterPatientForm() {
  const { t } = useTranslation();
  const [fields, setFields] = useState(EMPTY);
  const register = useRegisterPatient();
  const router = useRouter();
  const duplicate = register.error instanceof ApiError && register.error.status === 409;

  function set(name: keyof Fields, value: string) {
    setFields({ ...fields, [name]: value });
    // Any change makes a previous duplicate warning stale.
    if (register.isError) register.reset();
  }

  function save(allowDuplicate: boolean) {
    register.mutate(
      {
        ...fields,
        email: fields.email || null,
        phone: fields.phone || null,
        allow_duplicate: allowDuplicate,
      },
      { onSuccess: (patient) => router.push(paths.reception.patient(patient.id)) },
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    save(false);
  }

  return (
    <form className="flex max-w-2xl flex-col items-start gap-5" onSubmit={submit}>
      <p className="text-sm text-muted-foreground">{t("register.intro")}</p>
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
      <div className="flex w-full flex-wrap gap-4">
        <TextField
          className="flex-1 basis-36"
          label={t("patientForm.emailOptional")}
          type="email"
          autoComplete="off"
          value={fields.email}
          onChange={(e) => set("email", e.target.value)}
        />
        <TextField
          className="flex-1 basis-36"
          label={t("patientForm.phoneOptional")}
          type="tel"
          autoComplete="off"
          hint={t("patientForm.phoneHint")}
          value={fields.phone}
          onChange={(e) => set("phone", e.target.value)}
        />
      </div>
      {duplicate ? (
        <DuplicateWarning fields={fields} pending={register.isPending} onConfirm={() => save(true)} />
      ) : (
        register.isError && <FieldError>{t("register.failed")}</FieldError>
      )}
      {!duplicate && (
        <Button type="submit" pending={register.isPending}>
          {t("register.submit")}
        </Button>
      )}
    </form>
  );
}

/**
 * Same name and birth date as someone already registered: most often the same person, so
 * reception opens the existing record; a true namesake can still be registered on purpose.
 */
function DuplicateWarning(props: { fields: Fields; pending: boolean; onConfirm: () => void }) {
  const { t } = useTranslation();
  const { fields } = props;
  const matches = usePatients(fields.last_name).data?.filter(
    (p) =>
      fold(p.first_name) === fold(fields.first_name) &&
      fold(p.last_name) === fold(fields.last_name) &&
      p.birth_date === fields.birth_date,
  );

  return (
    <div className="flex w-full flex-col gap-4 rounded-card bg-primary-soft p-5 text-foreground md:p-6" role="alert">
      <p>
        <Trans i18nKey="register.duplicate" components={{ strong: <strong /> }} />
      </p>
      {matches && matches.length > 0 && (
        <ul className="divide-y divide-border">
          {matches.map((p) => (
            <li key={p.id} className="py-1">
              <Link
                className="inline-flex min-h-11 items-center rounded-sm font-semibold underline decoration-primary underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                href={paths.reception.patient(p.id)}
              >
                {t("register.openExisting", {
                  name: `${p.first_name} ${p.last_name}`,
                  date: formatDate(p.birth_date),
                })}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" pending={props.pending} onClick={props.onConfirm}>
          {t("register.registerAnyway")}
        </Button>
      </div>
    </div>
  );
}

/** Same comparison as the API: no case, no accents ("Elodie" is "Élodie"). */
function fold(name: string): string {
  return name.trim().normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("fr");
}
