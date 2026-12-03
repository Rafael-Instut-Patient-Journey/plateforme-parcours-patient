import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldDescription, FieldError, FieldLegend, FieldSet } from "@/components/ui/field";

import { ApiError } from "../../api/core/client";
import { useCareTeam } from "../../api/care_team";
import { APPOINTMENT_KINDS, NOTE_MAX_LENGTH, useBookAppointment, type AppointmentKind } from "../../api/scheduling";
import { SlotPicker } from "../appointments/SlotPicker";
import { instituteDateTime, instituteToday } from "../../lib/time";
import { Button } from "./Button";
import { SelectField } from "./SelectField";
import { TextArea } from "./TextArea";
import { TextField } from "./TextField";

const DURATIONS = [30, 45, 60, 90];
// The intake with a coordinator lasts about an hour or more, as the Institute describes it.
const COORDINATION_MINUTES = 60;
const SESSION_MINUTES = 45;

type Props = {
  patientId: string;
  /** Book only with this person: a practitioner booking a follow-up with themselves. */
  practitioner?: { id: string; name: string };
  /** The day the form opens on, e.g. the day reception is looking at; never before today. */
  initialDate?: string;
};

/** Book an appointment with a member of the patient's care team, picking from their free times. */
export function BookingForm({ patientId, practitioner, initialDate }: Props) {
  const { t } = useTranslation();
  const team = useCareTeam(patientId);
  const book = useBookAppointment();
  const [memberId, setMemberId] = useState(practitioner?.id ?? "");
  const [date, setDate] = useState(() => {
    const today = instituteToday();
    return initialDate && initialDate > today ? initialDate : today;
  });
  const [time, setTime] = useState("");
  const [minutes, setMinutes] = useState(SESSION_MINUTES);
  const [kind, setKind] = useState<AppointmentKind>("on_site");
  const [note, setNote] = useState("");
  const kindLegendId = useId();
  const kindHintId = useId();
  const [booked, setBooked] = useState(false);

  function chooseMember(id: string) {
    setMemberId(id);
    setTime("");
    const member = team.data?.find((m) => m.user_id === id);
    setMinutes(member?.role === "coordinator" ? COORDINATION_MINUTES : SESSION_MINUTES);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setBooked(false);
    // The time typed means the Institute's clock, even from a browser set to another zone.
    const start = instituteDateTime(date, time);
    const end = new Date(start.getTime() + minutes * 60_000);
    book.mutate(
      {
        patient_id: patientId,
        professional_id: memberId,
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        kind,
        note,
      },
      {
        onSuccess: () => {
          setBooked(true);
          setTime("");
          setNote("");
          setKind("on_site");
        },
      },
    );
  }

  const error =
    book.error instanceof ApiError && book.error.status === 409
      ? t("booking.errorTaken")
      : book.error instanceof ApiError && book.error.status === 400
        ? t("booking.errorPast")
        : book.isError
          ? t("booking.errorGeneric")
          : undefined;

  return (
    <form className="flex max-w-2xl flex-col items-start gap-5 *:data-[slot=field]:w-full" onSubmit={submit}>
      {practitioner ? (
        <p className="text-sm text-muted-foreground">{t("booking.withYou", { name: practitioner.name })}</p>
      ) : (
        <SelectField
          label={t("booking.with")}
          required
          value={memberId}
          onChange={(event) => chooseMember(event.target.value)}
          hint={team.data?.length === 0 ? t("booking.emptyTeamHint") : undefined}
        >
          <option value="">{t("booking.chooseMember")}</option>
          {team.data?.map((m) => (
            <option key={m.user_id} value={m.user_id}>
              {m.full_name} · {m.discipline ?? t(`labels.role.${m.role}`)}
            </option>
          ))}
        </SelectField>
      )}
      <FieldSet className="gap-2">
        <FieldLegend id={kindLegendId} variant="label">
          {t("booking.kind")}
        </FieldLegend>
        <ChoiceChips
          aria-labelledby={kindLegendId}
          aria-describedby={kindHintId}
          value={kind}
          onValueChange={(next) => setKind(next as AppointmentKind)}
        >
          {APPOINTMENT_KINDS.map((option) => (
            <ChoiceChip key={option} value={option}>
              {t(`booking.place.${option}`)}
            </ChoiceChip>
          ))}
        </ChoiceChips>
        <FieldDescription id={kindHintId}>{t("booking.kindHint")}</FieldDescription>
      </FieldSet>
      <div className="flex w-full flex-wrap gap-4 *:flex-1 *:basis-36">
        <TextField
          label={t("booking.date")}
          type="date"
          required
          min={instituteToday()}
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            setTime("");
          }}
        />
        <SelectField
          label={t("booking.duration")}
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
      <SlotPicker
        professionalId={memberId}
        day={date}
        minutes={minutes}
        value={time}
        onChange={setTime}
        context={{ patientId }}
      />
      <TextField
        label={t("booking.time")}
        type="time"
        required
        hint={t("booking.timeHint")}
        step={300}
        value={time}
        onChange={(event) => setTime(event.target.value)}
      />
      <TextArea
        label={t("booking.note")}
        rows={2}
        maxLength={NOTE_MAX_LENGTH}
        hint={t("booking.noteHint")}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      {error && <FieldError role="alert">{error}</FieldError>}
      {booked && (
        <p className="w-full rounded-lg bg-primary-soft px-4 py-3" role="status">
          {t("booking.booked")}
        </p>
      )}
      <Button type="submit" pending={book.isPending}>
        {t("booking.submit")}
      </Button>
    </form>
  );
}
