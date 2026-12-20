"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useParams } from "next/navigation";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { paths } from "@/lib/paths";

import { useAddToCareTeam } from "../../../api/care_team";
import { useMe } from "../../../api/identity_access";
import { usePermissions } from "../../../api/identity_access";
import { isDetail, usePatient } from "../../../api/patients";
import { Button } from "../../../components/forms/Button";
import { QueryState } from "../../../components/feedback/QueryState";
import { ResizableSplit } from "../../../components/layout/ResizableSplit";
import { formatDate, formatPhone } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { instituteToday } from "../../../lib/time";
import { AppointmentsSection } from "../../../components/patient/AppointmentsSection";
import { CareTeamSection } from "../../../components/patient/CareTeamSection";
import { AssessmentSection } from "./AssessmentSection";
import { ClinicalProfileSection } from "./ClinicalProfileSection";
import { ConcertationSection } from "./ConcertationSection";
import { MessagesSection } from "./MessagesSection";
import { PathwaySection } from "./PathwaySection";
import { ScoresSection } from "./ScoresSection";
import { SessionsSection } from "./SessionsSection";

// A label above its value, as in every panel of the file.
const DT = "text-sm font-medium text-muted-foreground";
const DD = "mb-3 font-semibold break-words last:mb-0";

// The file's main sections in reading order, with the heading each one carries.
const SECTIONS = [
  { id: "clinical-title", label: "clinical.title" },
  { id: "pathway-title", label: "pathway.title" },
  { id: "concertation-title", label: "concertation.section.title" },
  { id: "assessment-title", label: "assessments.title" },
  { id: "appointments-title", label: "appointments.title" },
  { id: "sessions-title", label: "sessions.title" },
  { id: "messages-title", label: "messages.title" },
] as const;

/** Whole years between a "YYYY-MM-DD" birth date and today at the Institute. */
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

/**
 * Brings a section's heading just below the sticky top bar and gives it focus. The browser's own
 * jump can't do it for the first section: the split layout clips the room kept above it.
 */
function jumpTo(event: React.MouseEvent, id: string) {
  const heading = document.getElementById(id);
  if (!heading) return;
  event.preventDefault();
  const room = parseFloat(getComputedStyle(heading).scrollMarginTop) || 0;
  window.scrollTo({ top: heading.getBoundingClientRect().top + window.scrollY - room });
  heading.setAttribute("tabindex", "-1");
  heading.focus({ preventScroll: true });
  history.replaceState(null, "", `#${id}`);
}

/**
 * A patient's file for the care team. Who the patient is sits in the header; the clinical record
 * reads as one document in the main column, and the people and scores around it in a side column
 * whose panels keep their own height.
 */
export function PatientFilePage() {
  const { t } = useTranslation();
  usePageTitle(t("patientFile.documentTitle"));
  const { patientId = "" } = useParams<{ patientId: string }>();
  const patient = usePatient(patientId);
  const me = useMe().data;
  const can = usePermissions();
  const takeOn = useAddToCareTeam();

  return (
    <QueryState query={patient}>
      {(record) => {
        const detail = isDetail(record);
        return (
          <div className="flex flex-col gap-6">
            <header className="flex flex-wrap items-end justify-between gap-4">
              <div className="flex min-w-0 flex-col gap-1">
                <h1 className="text-3xl leading-tight font-semibold tracking-tight wrap-anywhere">
                  {record.first_name} {record.last_name}
                </h1>
                <p className="text-muted-foreground">
                  {t("patientFile.age", { count: ageOn(record.birth_date, instituteToday()) })} ·{" "}
                  {t("patientFile.born", { date: formatDate(record.birth_date) })}
                </p>
              </div>
              {detail && (
                <Link
                  className={cn(buttonVariants({ variant: "outline" }), "max-sm:w-full")}
                  href={paths.pro.report(record.id)}
                >
                  {t("report.open")}
                </Link>
              )}
            </header>

            {detail && (
              <nav aria-label={t("patientFile.jumpTo")} className="border-y border-border">
                <ul className="flex flex-wrap gap-x-6">
                  {SECTIONS.map((section) => (
                    <li key={section.id}>
                      <a
                        className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground no-underline hover:text-primary"
                        href={`#${section.id}`}
                        onClick={(event) => jumpTo(event, section.id)}
                      >
                        {t(section.label)}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}

            <ResizableSplit
              id="patient-file"
              sidePosition="right"
              defaultSide={32}
              gutter="mx-5"
              className="items-start"
            >
              {/* The room jumpTo keeps above a section, so the sticky top bar doesn't cover it. */}
              <div className="flex min-w-0 flex-col [&_h2]:scroll-mt-24">
                {detail ? (
                  [
                    <ClinicalProfileSection key="clinical" patientId={record.id} />,
                    <PathwaySection key="pathway" patientId={record.id} />,
                    <ConcertationSection key="concertation" patientId={record.id} />,
                    <AssessmentSection key="assessment" patientId={record.id} />,
                    <AppointmentsSection key="appointments" patientId={record.id} />,
                    <SessionsSection key="sessions" patientId={record.id} />,
                    <MessagesSection key="messages" patientId={record.id} />,
                  ].map((section, index) => (
                    <div key={section.key} className={cn(index > 0 && "border-t border-border pt-8")}>
                      {section}
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col gap-5 rounded-lg bg-primary-soft px-4 py-3">
                    <p>{t("patientFile.noCoordinator")}</p>
                    {can.takeOnPatients && me && (
                      <div>
                        <Button
                          pending={takeOn.isPending}
                          onClick={() =>
                            takeOn.mutate({ patient_id: record.id, professional_id: me.id, reason: "care_team" })
                          }
                        >
                          {t("patientFile.takeOn")}
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <aside className="flex min-w-0 flex-col gap-5">
                <section
                  className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5"
                  aria-labelledby="info-title"
                >
                  <h2 id="info-title" className="text-lg font-semibold tracking-tight">
                    {t("patientFile.info")}
                  </h2>
                  <dl>
                    <dt className={DT}>{t("patientFile.email")}</dt>
                    <dd className={DD}>{record.email ?? "—"}</dd>
                    <dt className={DT}>{t("patientFile.phone")}</dt>
                    <dd className={cn(DD, "tabular-nums")}>{record.phone ? formatPhone(record.phone) : "—"}</dd>
                    {detail && record.medical_summary && (
                      <>
                        <dt className={DT}>{t("patientFile.medicalSummary")}</dt>
                        <dd className={DD}>{record.medical_summary}</dd>
                      </>
                    )}
                  </dl>
                </section>
                {detail && <CareTeamSection patientId={record.id} />}
                {detail && <ScoresSection patientId={record.id} />}
              </aside>
            </ResizableSplit>
          </div>
        );
      }}
    </QueryState>
  );
}
