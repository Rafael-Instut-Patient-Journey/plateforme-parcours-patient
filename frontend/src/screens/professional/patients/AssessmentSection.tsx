import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { usePatientAssessments, usePatientPathways, useRecordAssessment, type Assessment } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { FieldError } from "@/components/ui/field";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ASSESSMENT_TESTS, type AssessmentTest } from "../../../lib/carePlan";
import { formatDate, formatNumber } from "../../../lib/format";

const KINDS = ["intake", "review", "final"] as const;
type Kind = (typeof KINDS)[number];

function RecordForm({ pathwayId }: { pathwayId: string }) {
  const { t } = useTranslation();
  const record = useRecordAssessment();
  const [test, setTest] = useState<AssessmentTest>("k10");
  const [kind, setKind] = useState<Kind>("intake");
  const [value, setValue] = useState("");
  const range = ASSESSMENT_TESTS.find((r) => r.test === test)!;
  const number = value.trim() === "" ? null : Number(value.replace(",", "."));
  const valid = number !== null && !Number.isNaN(number) && number >= range.min && number <= range.max;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid || number === null) return;
    record.mutate({ pathwayId, body: { kind, test, value: number } }, { onSuccess: () => setValue("") });
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit} aria-label={t("assessments.record")}>
      <p className="text-lg font-semibold tracking-tight">{t("assessments.record")}</p>
      <div className="flex w-full flex-wrap gap-4 *:flex-1 *:basis-36">
        <SelectField
          label={t("assessments.test")}
          value={test}
          onChange={(event) => setTest(event.target.value as AssessmentTest)}
        >
          {ASSESSMENT_TESTS.map((r) => (
            <option key={r.test} value={r.test}>
              {t(`assessments.tests.${r.test}`)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t("assessments.milestone")}
          value={kind}
          onChange={(event) => setKind(event.target.value as Kind)}
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`labels.milestone.${k}`)}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t("assessments.value")}
          hint={t("assessments.valueHint", { min: range.min, max: range.max })}
          inputMode="decimal"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      </div>
      {record.isError && <FieldError role="alert">{t("assessments.failed")}</FieldError>}
      <div>
        <Button type="submit" pending={record.isPending} disabled={!valid}>
          {t("assessments.save")}
        </Button>
      </div>
    </form>
  );
}

function ScoreCell({ score }: { score: Assessment | undefined }) {
  const { t } = useTranslation();
  if (!score) return <span className="text-sm text-muted-foreground">—</span>;
  return (
    <span title={t("assessments.recordedBy", { name: score.recorded_by_name, date: formatDate(score.recorded_at) })}>
      <strong>{formatNumber(score.value)}</strong>
      {score.band && (
        <>
          <br />
          <span className="text-sm text-muted-foreground">{t(`assessments.bands.${score.band as "well"}`)}</span>
        </>
      )}
    </span>
  );
}

/** One row per test, one column per milestone: how each score moved. */
export function AssessmentTable({ scores }: { scores: Assessment[] }) {
  const { t } = useTranslation();
  const tests = ASSESSMENT_TESTS.filter((r) => scores.some((s) => s.test === r.test));
  return (
    <div className="overflow-hidden rounded-card border border-border bg-card">
      <Table className="tabular-nums">
        <TableHeader>
          <TableRow className="bg-muted hover:bg-muted">
            <TableHead scope="col" className="px-4 text-xs font-semibold text-muted-foreground">
              {t("assessments.test")}
            </TableHead>
            {KINDS.map((k) => (
              <TableHead key={k} scope="col" className="px-4 text-xs font-semibold text-muted-foreground">
                {t(`labels.milestone.${k}`)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {tests.map((r) => (
            <TableRow key={r.test}>
              <TableHead scope="row" className="h-auto px-4 py-3 font-medium whitespace-normal">
                {t(`assessments.tests.${r.test}`)}
              </TableHead>
              {KINDS.map((k) => (
                <TableCell key={k} className="px-4 py-3 whitespace-normal">
                  <ScoreCell score={scores.find((s) => s.test === r.test && s.kind === k)} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** The assessment day's scored tests, one row per test and one column per milestone. */
export function AssessmentSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const scores = usePatientAssessments(patientId);
  const pathways = usePatientPathways(patientId);
  const open = pathways.data?.find((p) => p.status === "open");

  return (
    <section
      className="mb-8 flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 md:p-6"
      aria-labelledby="assessment-title"
    >
      <h2 id="assessment-title" className="text-lg font-semibold tracking-tight">
        {t("assessments.title")}
      </h2>
      <p className="text-sm text-muted-foreground">{t("assessments.intro")}</p>
      <QueryState query={scores} empty={{ isEmpty: (list) => list.length === 0, title: t("assessments.empty") }}>
        {(list) => <AssessmentTable scores={list} />}
      </QueryState>
      {open ? (
        <RecordForm pathwayId={open.id} />
      ) : (
        pathways.data && <p className="text-sm text-muted-foreground">{t("assessments.noPathway")}</p>
      )}
    </section>
  );
}
