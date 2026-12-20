import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { FieldError } from "@/components/ui/field";

import { ApiError } from "../../../api/core/client";
import { useCancelMyAppointment, useMoveMyAppointment, useMyFreeSlots } from "../../../api/scheduling";
import { SlotChoices } from "../../../components/appointments/SlotPicker";
import { Button } from "../../../components/forms/Button";
import { TextField } from "../../../components/forms/TextField";
import { formatTime, formatWeekday } from "../../../lib/format";
import { useNow } from "../../../lib/hooks/useNow";
import { instituteDate, instituteDateTime, minutesBetween } from "../../../lib/time";
import type { Encounter } from "../encounters/encounters";

type Panel = "move" | "cancel";

/** The backend's notice period, only to pick a sensible first day: the backend decides. */
const DAY_MS = 86_400_000;

/**
 * The patient moves or cancels their own appointment, up to a day before; their practitioner is
 * told. Closer to the day, it says who can still change it. Nothing shows for a past, finished or
 * cancelled appointment, or a group class.
 */
export function ChangeMyAppointment({ encounter }: { encounter: Encounter }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Panel | null>(null);
  const panelId = useId();
  const now = useNow();
  const upcoming = encounter.status === "scheduled" && Date.parse(encounter.startsAt) > now.getTime();

  if (encounter.kind !== "individual" || !upcoming) return null;
  if (!encounter.patientCanChange) {
    return <p className="text-base text-muted-foreground">{t("myChange.tooLate")}</p>;
  }

  const toggle = (panel: Panel) => setOpen((current) => (current === panel ? null : panel));
  const what = encounter.title ?? t("patientHome.appointmentLabel");

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {(["move", "cancel"] as const).map((panel) => (
          <Button
            key={panel}
            variant="secondary"
            className="aria-expanded:border-selected-border aria-expanded:bg-selected aria-expanded:text-selected-foreground"
            aria-expanded={open === panel}
            aria-controls={open === panel ? panelId : undefined}
            onClick={() => toggle(panel)}
          >
            {t(`myChange.${panel}`)}
            <span className="sr-only">
              {" · "}
              {t("myChange.which", {
                what,
                day: formatWeekday(encounter.startsAt),
                time: formatTime(encounter.startsAt),
              })}
            </span>
          </Button>
        ))}
      </div>
      {open && (
        <div id={panelId} className="flex flex-col gap-4 rounded-md bg-muted p-4">
          {open === "move" ? (
            <MoveForm encounter={encounter} now={now} onDone={() => setOpen(null)} />
          ) : (
            <CancelForm encounter={encounter} onDone={() => setOpen(null)} />
          )}
        </div>
      )}
    </div>
  );
}

function MoveForm({ encounter, now, onDone }: { encounter: Encounter; now: Date; onDone: () => void }) {
  const { t } = useTranslation();
  const earliest = instituteDate(new Date(now.getTime() + DAY_MS).toISOString());
  const [day, setDay] = useState(() => {
    const own = instituteDate(encounter.startsAt);
    return own < earliest ? earliest : own;
  });
  const [time, setTime] = useState("");
  const slots = useMyFreeSlots(encounter.id, day);
  const move = useMoveMyAppointment();
  const minutes = minutesBetween(encounter.startsAt, encounter.endsAt);

  function submit(event: FormEvent) {
    event.preventDefault();
    const startsAt = instituteDateTime(day, time).toISOString();
    move.mutate({ appointmentId: encounter.id, startsAt }, { onSuccess: onDone });
  }

  return (
    <form
      className="flex flex-col items-start gap-4 *:data-[slot=field]:w-full"
      onSubmit={submit}
      aria-label={t("myChange.moveLabel")}
    >
      <p className="text-base text-muted-foreground">
        {t("myChange.moveIntro", { name: encounter.professionalName, minutes })}
      </p>
      <TextField
        label={t("myChange.newDay")}
        type="date"
        required
        min={earliest}
        value={day}
        onChange={(event) => {
          setDay(event.target.value);
          setTime("");
        }}
      />
      {day && <SlotChoices availability={slots} minutes={minutes} value={time} onChange={setTime} />}
      {move.isError && (
        <FieldError role="alert">
          {move.error instanceof ApiError && move.error.status === 409 ? t("myChange.taken") : t("myChange.failed")}
        </FieldError>
      )}
      <div className="flex flex-wrap gap-2">
        {time && (
          <Button type="submit" pending={move.isPending}>
            {t("myChange.moveTo", { time: formatTime(instituteDateTime(day, time).toISOString()) })}
          </Button>
        )}
        <Button variant="secondary" onClick={onDone} disabled={move.isPending}>
          {t("myChange.keep")}
        </Button>
      </div>
    </form>
  );
}

function CancelForm({ encounter, onDone }: { encounter: Encounter; onDone: () => void }) {
  const { t } = useTranslation();
  const cancel = useCancelMyAppointment();

  function submit(event: FormEvent) {
    event.preventDefault();
    cancel.mutate(encounter.id, { onSuccess: onDone });
  }

  return (
    <form className="flex flex-col items-start gap-4" onSubmit={submit} aria-label={t("myChange.cancelLabel")}>
      <p className="text-base">{t("myChange.cancelQuestion", { name: encounter.professionalName })}</p>
      {cancel.isError && <FieldError role="alert">{t("myChange.failed")}</FieldError>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" pending={cancel.isPending}>
          {t("myChange.cancelSubmit")}
        </Button>
        <Button variant="secondary" onClick={onDone} disabled={cancel.isPending}>
          {t("myChange.keep")}
        </Button>
      </div>
    </form>
  );
}
