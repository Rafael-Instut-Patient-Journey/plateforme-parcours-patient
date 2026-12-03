import { useId, useState, type FormEvent, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldError } from "@/components/ui/field";

import { ApiError } from "../../api/core/client";
import { useChangeEntryStatus, type EntryRequest, type EntryStatus } from "../../api/patients";
import { actionLabel, suggestedStatus } from "../../lib/entryRequests";
import { Button } from "../forms/Button";
import { TextField } from "../forms/TextField";

type Props = {
  request: EntryRequest;
  onDone: () => void;
  /** Shown under the choice when the pathway is about to start, e.g. a link to the patient's file. */
  startedHint?: ReactNode;
};

/**
 * Moves a request one step on. Only the steps the API allows are offered; planning the HDJ asks
 * for its date, typed by hand from what was agreed with the hospital. The suggested step is
 * preselected, never applied: nothing changes until the person confirms and the API accepts it.
 */
export function EntryStatusChanger({ request, onDone, startedHint }: Props) {
  const { t } = useTranslation();
  const change = useChangeEntryStatus();
  // The step the row already names is chosen in advance: usually one press to confirm.
  const [status, setStatus] = useState<EntryStatus | "">(() => suggestedStatus(request));
  const [hdjDate, setHdjDate] = useState(request.hdj_date ?? "");
  const legendId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!status) return;
    change.mutate(
      { requestId: request.id, status, hdj_date: status === "hdj_planned" ? hdjDate || null : null },
      { onSuccess: onDone },
    );
  }

  const conflict = change.error instanceof ApiError && change.error.status === 409;

  return (
    <form
      className="flex flex-col gap-4 rounded-lg bg-muted/60 p-4 md:p-5"
      onSubmit={submit}
      aria-label={t("intake.advanceFor", { name: request.patient_name })}
    >
      <div className="flex flex-col gap-2" role="group" aria-labelledby={legendId}>
        <p id={legendId} className="text-sm font-medium">
          {t("intake.chooseStep")}
        </p>
        <ChoiceChips
          value={status}
          onValueChange={(value) => {
            setStatus(value as EntryStatus);
            change.reset();
          }}
          aria-labelledby={legendId}
        >
          {request.next_statuses.map((next) => (
            <ChoiceChip key={next} value={next}>
              {actionLabel(request, next)}
            </ChoiceChip>
          ))}
        </ChoiceChips>
      </div>
      {status === "hdj_planned" && (
        <TextField
          className="sm:max-w-xs"
          label={t("intake.hdjDate")}
          hint={t("intake.hdjHint")}
          type="date"
          required
          min={request.received_on}
          value={hdjDate}
          onChange={(e) => setHdjDate(e.target.value)}
        />
      )}
      {status === "pathway_started" && startedHint && <p className="text-sm text-muted-foreground">{startedHint}</p>}
      {change.isError && (
        <FieldError>
          {conflict && status === "hdj_planned" && hdjDate && hdjDate < request.received_on
            ? t("intake.hdjInvalid")
            : conflict
              ? t("intake.moveFailed")
              : t("intake.failed")}
        </FieldError>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!status} pending={change.isPending}>
          {t("intake.confirm")}
        </Button>
        <Button variant="quiet" onClick={onDone} disabled={change.isPending}>
          {t("intake.cancel")}
        </Button>
      </div>
    </form>
  );
}
