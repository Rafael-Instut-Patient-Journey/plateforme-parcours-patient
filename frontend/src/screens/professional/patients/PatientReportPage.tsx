"use client";

import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useParams } from "next/navigation";

import { useCareTeam } from "../../../api/care_team";
import { usePatientAssessments, usePatientPathways } from "../../../api/pathways";
import { isDetail, useClinicalProfile, usePatient } from "../../../api/patients";
import { usePatientScores } from "../../../api/questionnaires";
import { paths } from "@/lib/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { CarePlan } from "../../../components/patient/CarePlan";
import { MilestonesTable } from "../../../components/tables/MilestonesTable";
import { formatChange, formatDate, formatMonth, formatNumber } from "../../../lib/format";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableRow } from "@/components/ui/table";
import { AssessmentTable } from "./AssessmentSection";
import { ClinicalSummary } from "./ClinicalProfileSection";

const MONTHS_SHOWN = 6;

const MUTED = "text-sm text-muted-foreground";

/** A label beside its value, in a fixed-width column so the values line up; stacked on phones. */
function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-5">
      <dt className="text-sm font-medium text-muted-foreground sm:w-44 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 font-semibold break-words text-foreground">{children}</dd>
    </div>
  );
}

function ReportSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex break-inside-avoid-page flex-col gap-3">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

/**
 * The pathway report, laid out for paper: identity, clinical profile, care team, each
 * milestone with its care plan, the assessment tests and quality of life. "Print" opens the
 * browser's dialog, where "Save as PDF" gives the file to send or file away.
 */
export function PatientReportPage() {
  const { t } = useTranslation();
  const { patientId = "" } = useParams<{ patientId: string }>();
  const patient = usePatient(patientId);
  const allowed = patient.data !== undefined && isDetail(patient.data);
  const profile = useClinicalProfile(patientId, allowed);
  const team = useCareTeam(patientId, allowed);
  const pathways = usePatientPathways(patientId, allowed);
  const assessments = usePatientAssessments(patientId, allowed);
  const scores = usePatientScores(patientId, allowed);
  const pathway = pathways.data?.find((p) => p.status === "open") ?? pathways.data?.[0];

  return (
    <QueryState query={patient}>
      {(record) => (
        <article className="mx-auto flex max-w-4xl flex-col gap-5 print:max-w-none">
          <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
            <Link
              href={paths.pro.patient(patientId)}
              className="inline-flex min-h-11 items-center font-semibold underline decoration-primary underline-offset-4"
            >
              {t("report.back")}
            </Link>
            <Button className="h-auto min-h-11 py-2 whitespace-normal" onClick={() => window.print()}>
              {t("report.print")}
            </Button>
          </div>
          <header className="flex flex-col gap-3 border-b-4 border-primary pb-4">
            <p className="font-bold tracking-wider text-muted-foreground uppercase">{t("report.brand")}</p>
            <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{t("report.title")}</h1>
            <dl className="grid gap-2">
              <Item label={t("report.patient")}>
                {record.first_name} {record.last_name}
              </Item>
              <Item label={t("patientFile.birthDate")}>{formatDate(record.birth_date)}</Item>
              {pathway && (
                <>
                  <Item label={t("report.coordinator")}>{pathway.coordinator_name}</Item>
                  <Item label={t("report.pathway")}>
                    {t("report.openedOn", { date: formatDate(pathway.opened_at) })}
                    {pathway.closed_at && ` · ${t("report.closedOn", { date: formatDate(pathway.closed_at) })}`}
                  </Item>
                </>
              )}
              <Item label={t("report.printedOn")}>{formatDate(new Date().toISOString())}</Item>
            </dl>
          </header>

          {!isDetail(record) ? (
            <p className="rounded-lg bg-primary-soft px-4 py-3">{t("report.notAllowed")}</p>
          ) : (
            <>
              <ReportSection title={t("clinical.title")}>
                <QueryState query={profile}>
                  {(data) =>
                    data.updated_at ? (
                      <ClinicalSummary profile={data} />
                    ) : (
                      <p className={MUTED}>{t("clinical.empty")}</p>
                    )
                  }
                </QueryState>
              </ReportSection>

              <ReportSection title={t("report.careTeam")}>
                <QueryState query={team}>
                  {(members) => (
                    <ul className="grid list-disc gap-2 pl-5">
                      {members.map((m) => (
                        <li key={m.assignment_id}>
                          {m.full_name}
                          {m.discipline && <span className={MUTED}> · {m.discipline}</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </QueryState>
              </ReportSection>

              <ReportSection title={t("report.milestones")}>
                {pathway && pathway.milestones.length > 0 ? (
                  <>
                    <MilestonesTable milestones={pathway.milestones} />
                    {pathway.milestones.map((m) => (
                      <div key={m.kind} className="mt-4 border-t border-border">
                        <h3 className="mt-4 mb-2 text-base font-bold">
                          {t(`labels.milestone.${m.kind}`)} · {formatDate(m.recorded_at)}
                        </h3>
                        <CarePlan goals={m.goal_codes} disciplines={m.discipline_codes} />
                        <dl className="mt-3 grid gap-2">
                          {m.symptoms.length > 0 && (
                            <>
                              <Item label={t("pathway.symptoms")}>
                                {m.symptoms.map((s) => `${s.name} (${s.intensity})`).join(", ")}
                              </Item>
                            </>
                          )}
                          {m.goals && (
                            <>
                              <Item label={t("pathway.goals")}>{m.goals}</Item>
                            </>
                          )}
                          {m.plan && (
                            <>
                              <Item label={t("pathway.plan")}>{m.plan}</Item>
                            </>
                          )}
                          {m.note && (
                            <>
                              <Item label={t("pathway.note")}>{m.note}</Item>
                            </>
                          )}
                        </dl>
                      </div>
                    ))}
                  </>
                ) : (
                  <p className={MUTED}>{t("report.noMilestone")}</p>
                )}
              </ReportSection>

              <ReportSection title={t("assessments.title")}>
                <QueryState query={assessments}>
                  {(list) =>
                    list.length > 0 ? (
                      <AssessmentTable scores={list} />
                    ) : (
                      <p className={MUTED}>{t("assessments.empty")}</p>
                    )
                  }
                </QueryState>
              </ReportSection>

              <ReportSection title={t("scores.title")}>
                <QueryState query={scores}>
                  {(list) =>
                    list.length > 0 ? (
                      <Table className="text-base tabular-nums">
                        <TableCaption className="mt-0 caption-top pb-2 text-left">{t("scores.caption")}</TableCaption>
                        <TableBody>
                          {list.slice(-MONTHS_SHOWN).map((s) => (
                            <TableRow key={s.period}>
                              <TableHead scope="row" className="h-auto py-3 font-medium">
                                {formatMonth(s.period)}
                              </TableHead>
                              <TableCell className="py-3 text-right font-semibold">{formatNumber(s.score)}</TableCell>
                              <TableCell className="py-3 text-right text-sm text-muted-foreground">
                                {s.change === null ? "" : formatChange(s.change)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <p className={MUTED}>{t("scores.empty")}</p>
                    )
                  }
                </QueryState>
              </ReportSection>
            </>
          )}
          <footer className="border-t border-border pt-3 text-sm text-muted-foreground">
            {t("report.confidential")}
          </footer>
        </article>
      )}
    </QueryState>
  );
}

// React Router loads a lazy route's component from this export.
