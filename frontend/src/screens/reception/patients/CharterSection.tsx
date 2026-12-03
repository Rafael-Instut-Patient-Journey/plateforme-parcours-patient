import type { TFunction } from "i18next";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { useCharter, useRecordCharter, type Charter, type CharterInput } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { TextField } from "../../../components/forms/TextField";
import { Badge } from "@/components/ui/badge";
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldError } from "@/components/ui/field";
import { formatDate } from "../../../lib/format";
import { instituteToday } from "../../../lib/time";

type CharterRecord = Charter["history"][number];
type ConsentKey = "consents_to_research" | "consents_to_report_sharing" | "consents_to_software";

const CONSENTS: { key: ConsentKey; label: "research" | "sharing" | "software" }[] = [
  { key: "consents_to_research", label: "research" },
  { key: "consents_to_report_sharing", label: "sharing" },
  { key: "consents_to_software", label: "software" },
];

/**
 * The charter signed at the HDJ and its three consents (research, sharing of reports between
 * practitioners, use of the software). A change is a new record: earlier ones stay in the history.
 */
export function CharterSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const charter = useCharter(patientId);
  const [editing, setEditing] = useState(false);

  return (
    <section
      className="mb-8 flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      aria-labelledby="charter-title"
    >
      <div className="flex flex-col gap-1">
        <h2 id="charter-title" className="text-lg font-semibold tracking-tight">
          {t("charter.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("charter.intro")}</p>
      </div>
      <QueryState query={charter}>
        {(data) =>
          editing ? (
            <CharterForm patientId={patientId} current={data.current} onDone={() => setEditing(false)} />
          ) : (
            <CharterView charter={data} onEdit={() => setEditing(true)} />
          )
        }
      </QueryState>
    </section>
  );
}

function CharterView({ charter, onEdit }: { charter: Charter; onEdit: () => void }) {
  const { t } = useTranslation();
  const current = charter.current;
  if (!current) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="font-medium">{t("charter.none")}</p>
        <p className="-mt-2 text-sm text-muted-foreground">{t("charter.noneHint")}</p>
        <Button onClick={onEdit}>{t("charter.record")}</Button>
      </div>
    );
  }
  const earlier = charter.history.slice(1);
  return (
    <div className="flex flex-col gap-4">
      <p className="font-semibold">{t("charter.signedOn", { date: formatDate(current.signed_on) })}</p>
      {/* The three consents side by side on a wide screen: the card's width is used, not left empty. */}
      <dl className="grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3">
        {CONSENTS.map(({ key, label }) => (
          <div
            key={key}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-card px-4 py-3 md:flex-col md:flex-nowrap md:items-start md:justify-start"
          >
            <dt className="text-sm">{t(`charter.consent.${label}`)}</dt>
            <dd>
              <Badge variant={current[key] ? "success" : "neutral"}>
                {current[key] ? t("charter.accepted") : t("charter.refused")}
              </Badge>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-sm text-muted-foreground">{recordedLine(current, t)}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onEdit}>
          {t("charter.change")}
        </Button>
      </div>
      {earlier.length > 0 && (
        <details className="group/history">
          <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-medium underline decoration-border-strong underline-offset-4">
            {t("charter.history", { count: earlier.length })}
          </summary>
          <ul className="mt-2 flex flex-col divide-y divide-border border-t border-border">
            {earlier.map((record) => (
              <li key={record.id} className="flex flex-col gap-1 py-2.5 text-sm">
                <span className="font-medium">{t("charter.signedOn", { date: formatDate(record.signed_on) })}</span>
                <span>
                  {CONSENTS.map(({ key, label }) =>
                    t("charter.short", {
                      consent: t(`charter.consentShort.${label}`),
                      answer: record[key] ? t("charter.yes") : t("charter.no"),
                    }),
                  ).join(" · ")}
                </span>
                <span className="text-muted-foreground">{recordedLine(record, t)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function recordedLine(record: CharterRecord, t: TFunction) {
  return t("charter.recordedBy", {
    name: record.recorded_by_name ?? t("charter.someone"),
    date: formatDate(record.recorded_at),
  });
}

type Answers = { [K in ConsentKey]: boolean | null };

function CharterForm(props: { patientId: string; current: CharterRecord | null; onDone: () => void }) {
  const { t } = useTranslation();
  const save = useRecordCharter(props.patientId);
  const [signedOn, setSignedOn] = useState(props.current?.signed_on ?? instituteToday());
  // A new charter starts with no answer: each consent is asked, never assumed.
  const [answers, setAnswers] = useState<Answers>({
    consents_to_research: props.current?.consents_to_research ?? null,
    consents_to_report_sharing: props.current?.consents_to_report_sharing ?? null,
    consents_to_software: props.current?.consents_to_software ?? null,
  });
  // Like the other forms, saving waits until it can succeed, and says what is missing.
  const incomplete = Object.values(answers).some((a) => a === null);
  const reasonId = useId();

  function submit(event: FormEvent) {
    event.preventDefault();
    if (incomplete) return;
    save.mutate({ ...(answers as Omit<CharterInput, "signed_on">), signed_on: signedOn }, { onSuccess: props.onDone });
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} aria-label={t("charter.record")}>
      <TextField
        className="sm:max-w-xs"
        label={t("charter.signedOnLabel")}
        type="date"
        required
        max={instituteToday()}
        value={signedOn}
        onChange={(e) => setSignedOn(e.target.value)}
      />
      <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border md:grid-cols-3">
        {CONSENTS.map(({ key, label }) => (
          <ConsentQuestion
            key={key}
            label={t(`charter.consent.${label}`)}
            value={answers[key]}
            onChange={(value) => setAnswers({ ...answers, [key]: value })}
          />
        ))}
      </div>
      {save.isError && <FieldError>{t("charter.failed")}</FieldError>}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="submit"
          disabled={incomplete}
          pending={save.isPending}
          aria-describedby={incomplete ? reasonId : undefined}
        >
          {t("charter.save")}
        </Button>
        <Button variant="quiet" onClick={props.onDone} disabled={save.isPending}>
          {t("intake.cancel")}
        </Button>
        {incomplete && (
          <p id={reasonId} className="text-sm text-muted-foreground">
            {t("charter.answerAll")}
          </p>
        )}
      </div>
    </form>
  );
}

function ConsentQuestion(props: { label: string; value: boolean | null; onChange: (value: boolean) => void }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="flex flex-col gap-2 bg-card px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6 md:flex-col md:items-start md:justify-between md:gap-3">
      <p id={id} className="text-sm font-medium">
        {props.label}
      </p>
      <ChoiceChips
        className="shrink-0 flex-nowrap"
        aria-labelledby={id}
        value={props.value === null ? "" : props.value ? "yes" : "no"}
        onValueChange={(value) => props.onChange(value === "yes")}
      >
        <ChoiceChip value="yes" className="min-w-20">
          {t("charter.yes")}
        </ChoiceChip>
        <ChoiceChip value="no" className="min-w-20">
          {t("charter.no")}
        </ChoiceChip>
      </ChoiceChips>
    </div>
  );
}
