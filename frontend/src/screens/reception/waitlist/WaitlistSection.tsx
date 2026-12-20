import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../../api/core/client";
import { useCareTeam } from "../../../api/care_team";
import { NOTE_MAX_LENGTH, useAddToWaitlist, useWaitlist } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { FieldError } from "@/components/ui/field";
import { formatDate } from "../../../lib/format";

const DURATIONS = [30, 45, 60, 90];
const SESSION_MINUTES = 45;

/** In the patient's file: whom they wait for, and putting them on a practitioner's list. */
export function WaitlistSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const waitlist = useWaitlist();

  return (
    <section
      className="mt-8 flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      aria-labelledby="waitlist-title"
    >
      <div className="flex flex-col gap-1">
        <h2 id="waitlist-title" className="text-lg font-semibold tracking-tight">
          {t("waitlist.section")}
        </h2>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("waitlist.sectionIntro")}</p>
      </div>
      <QueryState query={waitlist}>
        {(list) => {
          const mine = list.filter((entry) => entry.patient_id === patientId);
          return (
            <>
              {mine.length === 0 ? (
                <p className="font-medium">{t("waitlist.notWaiting")}</p>
              ) : (
                <ul className="flex flex-col gap-1">
                  {mine.map((entry) => (
                    <li key={entry.id}>
                      <span className="font-medium">{t("waitlist.waitsFor", { name: entry.professional_name })}</span>
                      <span className="text-sm text-muted-foreground">
                        {" · "}
                        {t("waitlist.waitingSince", { date: formatDate(entry.created_at) })}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <WaitlistForm patientId={patientId} waitingFor={mine.map((entry) => entry.professional_id)} />
            </>
          );
        }}
      </QueryState>
    </section>
  );
}

function WaitlistForm({ patientId, waitingFor }: { patientId: string; waitingFor: string[] }) {
  const { t } = useTranslation();
  const team = useCareTeam(patientId);
  const add = useAddToWaitlist();
  const [memberId, setMemberId] = useState("");
  const [minutes, setMinutes] = useState(SESSION_MINUTES);
  const [note, setNote] = useState("");
  const [added, setAdded] = useState(false);
  const choices = team.data?.filter((member) => !waitingFor.includes(member.user_id)) ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    setAdded(false);
    add.mutate(
      { patient_id: patientId, professional_id: memberId, minutes, note },
      {
        onSuccess: () => {
          setAdded(true);
          setMemberId("");
          setNote("");
        },
      },
    );
  }

  const error =
    add.error instanceof ApiError && add.error.status === 409
      ? t("waitlist.already")
      : add.isError
        ? t("waitlist.failed")
        : undefined;

  // Already waiting for everyone in the team: there is nobody left to choose.
  if (team.data && team.data.length > 0 && choices.length === 0 && !added) return null;
  return (
    <form className="flex max-w-2xl flex-col items-start gap-4 *:data-[slot=field]:w-full" onSubmit={submit}>
      <div className="flex w-full flex-wrap gap-4 *:flex-1 *:basis-48">
        <SelectField
          label={t("waitlist.with")}
          required
          value={memberId}
          onChange={(event) => setMemberId(event.target.value)}
          hint={team.data?.length === 0 ? t("waitlist.emptyTeam") : undefined}
        >
          <option value="">{t("waitlist.choose")}</option>
          {choices.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {m.full_name} · {m.discipline ?? t(`labels.role.${m.role}`)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t("waitlist.duration")}
          value={minutes}
          onChange={(event) => setMinutes(Number(event.target.value))}
        >
          {DURATIONS.map((d) => (
            <option key={d} value={d}>
              {t("format.minutes", { minutes: d })}
            </option>
          ))}
        </SelectField>
      </div>
      <TextField
        label={t("waitlist.note")}
        hint={t("waitlist.noteHint")}
        maxLength={NOTE_MAX_LENGTH}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {error && <FieldError role="alert">{error}</FieldError>}
      {added && (
        <p className="w-full rounded-lg bg-primary-soft px-4 py-3" role="status">
          {t("waitlist.added")}
        </p>
      )}
      <Button type="submit" variant="secondary" pending={add.isPending}>
        {t("waitlist.submit")}
      </Button>
    </form>
  );
}
