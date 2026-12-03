import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../../api/core/client";
import {
  useCreateEntryRequest,
  usePatients,
  useRegisterPatient,
  type EntryRequest,
  type EntryRoute,
} from "../../../api/patients";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { TextArea } from "../../../components/forms/TextArea";
import { TextField } from "../../../components/forms/TextField";
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldError } from "@/components/ui/field";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { ENTRY_ROUTES } from "../../../lib/entryRequests";
import { formatDate } from "../../../lib/format";
import { useDebouncedValue } from "../../../lib/hooks/useDebouncedValue";
import { instituteToday } from "../../../lib/time";

const NOTE_MAX = 500;
const SEARCH_MIN = 2;
const RESULTS_SHOWN = 6;
const NEW_PATIENT = { first_name: "", last_name: "", birth_date: "", email: "", phone: "" };

type Who = "existing" | "new";

/**
 * A request that has just arrived: who it is for (someone already registered, or registered here
 * with the usual rules and duplicate check), its route, the referring doctor and an
 * administrative note. Nothing clinical is asked for.
 */
export function NewEntryRequestForm({ onSaved }: { onSaved: (request: EntryRequest) => void }) {
  const { t } = useTranslation();
  const [who, setWho] = useState<Who>("existing");
  const [patientId, setPatientId] = useState("");
  // Kept once registered, so a retry after a failed request doesn't register the person twice.
  const [registeredId, setRegisteredId] = useState("");
  const [person, setPerson] = useState(NEW_PATIENT);
  const [request, setRequest] = useState({ route: "", referring_doctor: "", received_on: instituteToday(), note: "" });
  const [missingPatient, setMissingPatient] = useState(false);
  const register = useRegisterPatient();
  const create = useCreateEntryRequest();
  const duplicate = register.error instanceof ApiError && register.error.status === 409;
  const alreadyOpen = create.error instanceof ApiError && create.error.status === 409;

  function setField(name: keyof typeof person, value: string) {
    setPerson({ ...person, [name]: value });
    setRegisteredId("");
    if (register.isError) register.reset();
  }

  function createRequest(forPatient: string) {
    create.mutate(
      {
        patient_id: forPatient,
        route: request.route as EntryRoute,
        referring_doctor: request.referring_doctor || null,
        received_on: request.received_on,
        note: request.note || null,
      },
      { onSuccess: onSaved },
    );
  }

  function save(allowDuplicate = false) {
    if (who === "existing") {
      if (!patientId) return setMissingPatient(true);
      return createRequest(patientId);
    }
    if (registeredId) return createRequest(registeredId);
    register.mutate(
      { ...person, email: person.email || null, phone: person.phone || null, allow_duplicate: allowDuplicate },
      {
        onSuccess: (patient) => {
          setRegisteredId(patient.id);
          createRequest(patient.id);
        },
      },
    );
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    save();
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={submit} aria-label={t("intake.form.title")}>
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-3 text-base font-semibold tracking-tight">{t("intake.form.who")}</legend>
        <Segmented
          value={who}
          onValueChange={(value) => setWho(value as Who)}
          aria-label={t("intake.form.who")}
          className="max-sm:w-full max-sm:*:flex-1"
        >
          <SegmentedItem value="existing">{t("intake.form.existing")}</SegmentedItem>
          <SegmentedItem value="new">{t("intake.form.newPatient")}</SegmentedItem>
        </Segmented>
        {who === "existing" ? (
          <PatientPicker
            value={patientId}
            onChange={(id) => {
              setPatientId(id);
              setMissingPatient(false);
            }}
            error={missingPatient ? t("intake.form.pickRequired") : undefined}
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="flex w-full flex-wrap gap-4">
              <TextField
                className="flex-1 basis-40"
                label={t("patientForm.firstName")}
                required
                autoComplete="off"
                value={person.first_name}
                onChange={(e) => setField("first_name", e.target.value)}
              />
              <TextField
                className="flex-1 basis-40"
                label={t("patientForm.lastName")}
                required
                autoComplete="off"
                value={person.last_name}
                onChange={(e) => setField("last_name", e.target.value)}
              />
            </div>
            <div className="flex w-full flex-wrap gap-4">
              <TextField
                className="flex-1 basis-40"
                label={t("patientForm.birthDate")}
                type="date"
                required
                min="1900-01-01"
                max={instituteToday()}
                value={person.birth_date}
                onChange={(e) => setField("birth_date", e.target.value)}
              />
              <TextField
                className="flex-1 basis-40"
                label={t("patientForm.phoneOptional")}
                type="tel"
                autoComplete="off"
                value={person.phone}
                onChange={(e) => setField("phone", e.target.value)}
              />
            </div>
            <TextField
              label={t("patientForm.emailOptional")}
              type="email"
              autoComplete="off"
              value={person.email}
              onChange={(e) => setField("email", e.target.value)}
            />
            {duplicate && (
              <div className="flex flex-col gap-3 rounded-lg bg-primary-soft p-4 text-foreground" role="alert">
                <p className="text-sm">{t("intake.form.duplicate")}</p>
                <Button variant="secondary" className="self-start" onClick={() => save(true)}>
                  {t("intake.form.registerAnyway")}
                </Button>
              </div>
            )}
          </div>
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-4 border-t border-border pt-5">
        <legend className="sr-only">{t("intake.form.request")}</legend>
        <div className="flex w-full flex-wrap gap-4">
          <SelectField
            className="flex-1 basis-56"
            label={t("intake.form.route")}
            required
            value={request.route}
            onChange={(e) => setRequest({ ...request, route: e.target.value })}
          >
            <option value="" disabled>
              {t("intake.form.routePlaceholder")}
            </option>
            {ENTRY_ROUTES.map((route) => (
              <option key={route} value={route}>
                {t(`intake.route.${route}`)}
              </option>
            ))}
          </SelectField>
          <TextField
            className="flex-1 basis-40"
            label={t("intake.form.receivedOn")}
            type="date"
            required
            max={instituteToday()}
            value={request.received_on}
            onChange={(e) => setRequest({ ...request, received_on: e.target.value })}
          />
        </div>
        <TextField
          label={t("intake.form.doctor")}
          autoComplete="off"
          maxLength={200}
          value={request.referring_doctor}
          onChange={(e) => setRequest({ ...request, referring_doctor: e.target.value })}
        />
        <TextArea
          label={t("intake.form.note")}
          hint={t("intake.form.noteHint")}
          rows={3}
          maxLength={NOTE_MAX}
          value={request.note}
          onChange={(e) => setRequest({ ...request, note: e.target.value })}
        />
      </fieldset>

      {create.isError && (
        <FieldError>{alreadyOpen ? t("intake.form.alreadyOpen") : t("intake.form.failed")}</FieldError>
      )}
      {register.isError && !duplicate && <FieldError>{t("register.failed")}</FieldError>}
      <Button type="submit" className="self-start max-sm:w-full" pending={register.isPending || create.isPending}>
        {t("intake.form.submit")}
      </Button>
    </form>
  );
}

/** Find the person among registered patients by name or phone, and pick one. */
function PatientPicker(props: { value: string; onChange: (id: string) => void; error?: string }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search.trim());
  const patients = usePatients(term.length >= SEARCH_MIN ? term : "");
  const listId = useId();
  const searching = term.length >= SEARCH_MIN;
  const results = searching ? (patients.data ?? []).slice(0, RESULTS_SHOWN) : [];

  return (
    <div className="flex flex-col gap-3">
      <TextField
        label={t("intake.form.search")}
        hint={t("intake.form.searchHint")}
        type="search"
        autoComplete="off"
        value={search}
        error={props.error}
        onChange={(e) => setSearch(e.target.value)}
      />
      {searching && patients.isSuccess && results.length === 0 && (
        <p className="text-sm text-muted-foreground" role="status">
          {t("intake.form.noMatch")}
        </p>
      )}
      {searching && patients.isError && <FieldError>{t("feedback.errorTitle")}</FieldError>}
      {results.length > 0 && (
        <>
          <p id={listId} className="sr-only">
            {t("intake.form.pick")}
          </p>
          <ChoiceChips
            value={props.value}
            onValueChange={props.onChange}
            aria-labelledby={listId}
            className="flex-col items-stretch sm:flex-row sm:items-start"
          >
            {results.map((p) => (
              <ChoiceChip key={p.id} value={p.id} className="justify-start gap-2 text-left">
                <span>
                  {p.first_name} {p.last_name}
                </span>
                <span className="text-sm font-normal text-muted-foreground">{formatDate(p.birth_date)}</span>
              </ChoiceChip>
            ))}
          </ChoiceChips>
        </>
      )}
    </div>
  );
}
