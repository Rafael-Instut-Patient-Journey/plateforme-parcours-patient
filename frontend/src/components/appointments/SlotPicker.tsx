import type { UseQueryResult } from "@tanstack/react-query";
import { useId } from "react";
import { useTranslation } from "react-i18next";

import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldLegend, FieldSet } from "@/components/ui/field";

import type { Schemas } from "../../api/core/client";
import { useAvailability, type AvailabilityFor } from "../../api/scheduling";
import { formatTime } from "../../lib/format";
import { instituteClock } from "../../lib/time";

type Props = {
  professionalId: string;
  day: string;
  minutes: number;
  /** The chosen time on the Institute's clock, "14:30". */
  value: string;
  onChange: (time: string) => void;
  /** Also leave out the patient's other bookings, and the appointment being moved. */
  context?: AvailabilityFor;
};

const NOON = "12:00";

/** The practitioner's free times that day, as large tappable choices: no phoning around. */
export function SlotPicker({ professionalId, day, minutes, value, onChange, context }: Props) {
  const { t } = useTranslation();
  const availability = useAvailability(professionalId, day, minutes, context);

  if (!professionalId || !day) {
    return <p className="text-sm text-muted-foreground">{t("slots.chooseFirst")}</p>;
  }
  return <SlotChoices availability={availability} minutes={minutes} value={value} onChange={onChange} />;
}

type ChoicesProps = {
  availability: UseQueryResult<Schemas["Availability"]>;
  minutes: number;
  /** The chosen time on the Institute's clock, "14:30". */
  value: string;
  onChange: (time: string) => void;
};

/** Free times from any availability query, grouped into morning and afternoon. */
export function SlotChoices({ availability, minutes, value, onChange }: ChoicesProps) {
  const { t } = useTranslation();
  const legendId = useId();

  if (availability.isPending) {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        {t("slots.searching")}
      </p>
    );
  }
  if (availability.isError) {
    return <p className="text-sm text-muted-foreground">{t("slots.unavailable")}</p>;
  }

  const slots = availability.data.free.map((slot) => ({ time: instituteClock(slot.starts_at), at: slot.starts_at }));
  if (slots.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("slots.none", { minutes })}</p>;
  }

  const groups = [
    { label: t("slots.morning"), slots: slots.filter((s) => s.time < NOON) },
    { label: t("slots.afternoon"), slots: slots.filter((s) => s.time >= NOON) },
  ].filter((group) => group.slots.length > 0);

  return (
    <div className="flex flex-col gap-5">
      {groups.map((group, index) => (
        <FieldSet key={group.label} className="gap-2">
          <FieldLegend id={`${legendId}-${index}`} variant="label">
            {group.label}{" "}
            <span className="text-sm font-normal text-muted-foreground">{t("slots.freeOf", { minutes })}</span>
          </FieldLegend>
          <ChoiceChips
            aria-labelledby={`${legendId}-${index}`}
            value={group.slots.some((slot) => slot.time === value) ? value : ""}
            onValueChange={onChange}
          >
            {group.slots.map((slot) => (
              <ChoiceChip key={slot.at} value={slot.time} className="tabular-nums">
                {formatTime(slot.at)}
              </ChoiceChip>
            ))}
          </ChoiceChips>
        </FieldSet>
      ))}
    </div>
  );
}
