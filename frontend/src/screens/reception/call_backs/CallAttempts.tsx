"use client";

import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ApiError, type Schemas } from "../../../api/core/client";
import { useLogCall, type CallOutcome } from "../../../api/reception";
import { Button } from "../../../components/forms/Button";
import { TextField } from "../../../components/forms/TextField";
import { Badge } from "@/components/ui/badge";
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { formatDate, formatTime } from "../../../lib/format";

type CallAttempt = Schemas["CallAttemptOut"];
type FollowUpFlag = Schemas["FollowUpFlag"];

// Kept in step with CALL_NOTE_MAX_LENGTH in the reception module: the server refuses longer.
const NOTE_MAX_LENGTH = 200;

/** The fixed outcomes, in the order a caller thinks of them: reached first, then not. */
export const OUTCOMES: CallOutcome[] = [
  "rebooked",
  "message_left",
  "no_answer",
  "email_sent",
  "wrong_number",
  "declined",
];

const OUTCOME_BADGE = {
  rebooked: "success",
  message_left: "info",
  no_answer: "neutral",
  email_sent: "neutral",
  wrong_number: "warning",
  declined: "warning",
} as const;

export function OutcomeBadge({ outcome }: { outcome: CallOutcome }) {
  const { t } = useTranslation();
  return <Badge variant={OUTCOME_BADGE[outcome]}>{t(`calls.outcome.${outcome}`)}</Badge>;
}

/** "Perdu de vue ?" or "Confirmé perdu de vue", with the rules that matched, in words. */
export function FollowUpSummary({ flag }: { flag: FollowUpFlag }) {
  const { t } = useTranslation();
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge variant={flag.status === "confirmed_lost" ? "destructive" : "warning"}>
        {t(`followUp.${flag.status}`)}
      </Badge>
      {flag.reasons.length > 0 && (
        <span className="text-sm text-muted-foreground">
          {flag.reasons.map((reason) => t(`followUp.reason.${reason}`)).join(" · ")}
        </span>
      )}
    </span>
  );
}

/** One line summing up the calls so far: how many, and how the last one went. */
export function LastCallLine({ attempts }: { attempts: CallAttempt[] }) {
  const { t } = useTranslation();
  const [last] = attempts;
  if (!last) return <span className="text-sm text-muted-foreground">{t("calls.none")}</span>;
  return (
    <span className="text-sm text-muted-foreground">
      {t("calls.count", { count: attempts.length })}
      {" · "}
      {t("calls.last", { date: formatDate(last.called_at), outcome: t(`calls.outcome.${last.outcome}`) })}
    </span>
  );
}

/** Every call, newest first: when, how it went, who called, and the administrative note. */
export function CallHistory({ attempts }: { attempts: CallAttempt[] }) {
  const { t } = useTranslation();
  if (attempts.length === 0) return <p className="text-sm text-muted-foreground">{t("calls.none")}</p>;
  return (
    <ol className="grid gap-3">
      {attempts.map((a) => (
        <li key={a.id} className="grid gap-1 border-l-2 border-border pl-3">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
            <time className="font-medium tabular-nums" dateTime={a.called_at}>
              {t("calls.at", { date: formatDate(a.called_at), time: formatTime(a.called_at) })}
            </time>
            <OutcomeBadge outcome={a.outcome} />
            {a.called_by_name && (
              <span className="text-muted-foreground">{t("calls.by", { name: a.called_by_name })}</span>
            )}
          </p>
          {a.note && <p className="text-sm wrap-anywhere text-foreground">{a.note}</p>}
        </li>
      ))}
    </ol>
  );
}

/** Log a call just made: how it went, as one quick choice, and an optional short note. Saving
 * waits for the outcome, and says so, like the other forms. */
export function CallLogForm({ patientId, patientName }: { patientId: string; patientName: string }) {
  const { t } = useTranslation();
  const logCall = useLogCall();
  const [outcome, setOutcome] = useState<CallOutcome | "">("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(false);
  const legendId = useId();
  const reasonId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!outcome) return;
    setSaved(false);
    logCall.mutate(
      { patient_id: patientId, outcome, note: note.trim() || null },
      {
        onSuccess: () => {
          setOutcome("");
          setNote("");
          setSaved(true);
        },
      },
    );
  }

  const failure =
    logCall.error instanceof ApiError && logCall.error.status === 403 ? t("calls.notAllowed") : t("calls.failed");

  return (
    <form className="grid gap-4" onSubmit={submit} noValidate>
      <div role="group" aria-labelledby={legendId} className="grid gap-2">
        <p id={legendId} className="text-sm font-semibold">
          {t("calls.outcomeLabel")}
        </p>
        <ChoiceChips
          value={outcome}
          onValueChange={(value) => {
            setOutcome(value as CallOutcome);
            setSaved(false);
          }}
          aria-labelledby={legendId}
        >
          {OUTCOMES.map((value) => (
            <ChoiceChip key={value} value={value}>
              {t(`calls.outcome.${value}`)}
            </ChoiceChip>
          ))}
        </ChoiceChips>
      </div>
      <TextField
        label={t("calls.note")}
        hint={t("calls.noteHint")}
        value={note}
        maxLength={NOTE_MAX_LENGTH}
        onChange={(event) => setNote(event.target.value)}
        autoComplete="off"
      />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          type="submit"
          disabled={!outcome}
          pending={logCall.isPending}
          aria-describedby={!outcome && !saved ? reasonId : undefined}
          className="max-sm:w-full"
        >
          {t("calls.save")} <span className="sr-only">{t("calls.forName", { name: patientName })}</span>
        </Button>
        {!outcome && !saved && (
          <p id={reasonId} className="text-sm text-muted-foreground">
            {t("calls.pickOutcome")}
          </p>
        )}
        <p role="status" className="text-sm">
          {saved && <span className="text-success">{t("calls.saved")}</span>}
          {logCall.isError && <span className="font-medium text-destructive">{failure}</span>}
        </p>
      </div>
    </form>
  );
}
