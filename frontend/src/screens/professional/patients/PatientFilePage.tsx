"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";
import { useParams } from "next/navigation";

import { cn } from "cn";

import { buttonVariants } from "@/components/ui/button";
import { ScrollRow } from "@/components/ui/scroll-row";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { paths } from "@/lib/paths";

import { useAddToCareTeam } from "../../../api/care_team";
import type { Schemas } from "../../../api/core/client";
import { useMe, usePermissions } from "../../../api/identity_access";
import { usePatientPathways } from "../../../api/pathways";
import { isDetail, usePatient } from "../../../api/patients";
import { usePatientAppointments } from "../../../api/scheduling";
import { Button } from "../../../components/forms/Button";
import { QueryState } from "../../../components/feedback/QueryState";
import { AppointmentsSection, splitAppointments } from "../../../components/patient/AppointmentsSection";
import { formatDate, formatTime, formatWeekday } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { instituteToday } from "../../../lib/time";
import { AssessmentSection } from "./AssessmentSection";
import { ConcertationSection } from "./ConcertationSection";
import { FileDetails } from "./FileDetails";
import { FILE_PARTS, useFilePart, type FilePart } from "./filePart";
import { FileSummary } from "./FileSummary";
import { MessagesSection } from "./MessagesSection";
import { PathwaySection } from "./PathwaySection";
import { SessionsSection } from "./SessionsSection";

type Patient = Schemas["PatientDetail"];

const PART_LABEL = {
  synthese: "patientFile.summary",
  parcours: "patientFile.pathway",
  "rendez-vous": "patientFile.care",
  messages: "patientFile.messages",
} as const;

// The header band runs edge to edge: the page gives up the shell's margins and each part takes
// them back, so its content still lines up with every other page.
const FULL_BLEED = "-mx-4 -mt-5 md:-mx-6 md:-mt-6 lg:-mx-8 lg:-mt-8 xl:-mx-11 xl:-mt-11";
const INSET = "mx-auto w-full max-w-330 px-4 md:px-6 lg:px-8 xl:px-11";

/** Whole years between a "YYYY-MM-DD" birth date and today at the Institute. */
export function ageOn(birthDate: string, today: string): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

/**
 * A patient's file. For the care team, who the patient is stays in view above four tabs, so each
 * part is one press away instead of far down one page. Anyone else sees the contact details only.
 */
export function PatientFilePage() {
  const { t } = useTranslation();
  usePageTitle(t("patientFile.documentTitle"));
  const { patientId = "" } = useParams<{ patientId: string }>();
  const patient = usePatient(patientId);

  return (
    <QueryState query={patient}>
      {(record) => (isDetail(record) ? <PatientFile patient={record} /> : <OutsideCareTeam patient={record} />)}
    </QueryState>
  );
}

function PatientFile({ patient }: { patient: Patient }) {
  const { t } = useTranslation();
  const [part, setPart] = useFilePart();

  function show(next: FilePart) {
    setPart(next);
    // A tab opens at its top, not wherever the last one was scrolled to.
    window.scrollTo({ top: 0 });
  }

  return (
    <Tabs
      value={part}
      onValueChange={(next) => show(next as FilePart)}
      data-layout="full"
      // The room kept above anything focused or linked to, so the sticky header doesn't cover it.
      className={cn("gap-0 **:scroll-mt-32 lg:**:scroll-mt-56", FULL_BLEED)}
    >
      {/* On a laptop the whole header stays; on a phone, or a very short window, the tabs only. */}
      <div className="max-lg:contents lg:border-b lg:border-border lg:bg-card lg:[@media(min-height:42rem)]:sticky lg:[@media(min-height:42rem)]:top-17.25 lg:[@media(min-height:42rem)]:z-9">
        <div className="bg-card">
          <PatientHeader patient={patient} className={cn(INSET, "pt-5 pb-3 lg:pt-6 lg:pb-2")} />
        </div>
        <div className="z-9 bg-card max-lg:sticky max-lg:top-16.25 max-lg:border-b max-lg:border-border max-lg:md:top-17.25">
          <ScrollRow follow={part} className={INSET}>
            <TabsList
              variant="line"
              aria-label={t("patientFile.parts")}
              className="-mx-2 gap-2 p-0 group-data-horizontal/tabs:h-12"
            >
              {FILE_PARTS.map((id) => (
                <TabsTrigger
                  key={id}
                  value={id}
                  className="h-full flex-none rounded-md border-0 px-2 text-[15px] text-muted-foreground group-data-horizontal/tabs:after:inset-x-2 group-data-horizontal/tabs:after:bottom-0 after:h-0.75! after:rounded-t-full after:bg-primary focus-visible:ring-0 focus-visible:outline-2 focus-visible:-outline-offset-2 data-active:font-semibold"
                >
                  {t(PART_LABEL[id])}
                </TabsTrigger>
              ))}
            </TabsList>
          </ScrollRow>
        </div>
      </div>

      <div className={cn(INSET, "pt-5 text-base lg:pt-7")}>
        <TabsContent value="synthese" className="text-base">
          <FileSummary patient={patient} onSeePathway={() => show("parcours")} />
        </TabsContent>
        <TabsContent
          value="parcours"
          className="max-w-4xl text-base [&>section+section]:border-t [&>section+section]:border-border [&>section+section]:pt-8"
        >
          <PathwaySection patientId={patient.id} />
          <AssessmentSection patientId={patient.id} />
          <ConcertationSection patientId={patient.id} />
        </TabsContent>
        <TabsContent value="rendez-vous" className="flex max-w-4xl flex-col gap-5 text-base">
          <AppointmentsSection patientId={patient.id} />
          <SessionsSection patientId={patient.id} />
        </TabsContent>
        <TabsContent value="messages" className="max-w-3xl text-base">
          <MessagesSection patientId={patient.id} />
        </TabsContent>
      </div>
    </Tabs>
  );
}

/** Who this is, who coordinates their care and when they come next: true whichever tab is open. */
function PatientHeader({ patient, className }: { patient: Patient; className: string }) {
  const { t } = useTranslation();
  const coordinator = usePatientPathways(patient.id).data?.find((p) => p.status === "open")?.coordinator_name;
  const appointments = usePatientAppointments(patient.id).data;
  const next = appointments && splitAppointments(appointments, new Date()).upcoming.at(0);

  return (
    <header className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-3", className)}>
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="text-2xl leading-tight font-semibold tracking-tight wrap-anywhere lg:text-3xl">
          {patient.first_name} {patient.last_name}
        </h1>
        <p className="text-sm text-muted-foreground md:text-base">
          {[
            t("patientFile.age", { count: ageOn(patient.birth_date, instituteToday()) }),
            t("patientFile.born", { date: formatDate(patient.birth_date) }),
            coordinator && t("patientFile.coordination", { name: coordinator }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {appointments && (
          <p className="text-sm font-medium tabular-nums">
            {next
              ? t("patientFile.next", { date: formatWeekday(next.starts_at), time: formatTime(next.starts_at) })
              : t("patientFile.noNext")}
          </p>
        )}
        <Link className={cn(buttonVariants({ variant: "outline" }))} href={paths.pro.report(patient.id)}>
          {t("report.open")}
        </Link>
      </div>
    </header>
  );
}

function OutsideCareTeam({ patient }: { patient: Schemas["PatientAdministrative"] }) {
  const { t } = useTranslation();
  const me = useMe().data;
  const can = usePermissions();
  const takeOn = useAddToCareTeam();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex min-w-0 flex-col gap-1">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight wrap-anywhere">
          {patient.first_name} {patient.last_name}
        </h1>
        <p className="text-muted-foreground">
          {t("patientFile.age", { count: ageOn(patient.birth_date, instituteToday()) })} ·{" "}
          {t("patientFile.born", { date: formatDate(patient.birth_date) })}
        </p>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col items-start gap-5 rounded-lg bg-primary-soft px-4 py-3">
          <p>{t("patientFile.noCoordinator")}</p>
          {can.takeOnPatients && me && (
            <Button
              pending={takeOn.isPending}
              onClick={() => takeOn.mutate({ patient_id: patient.id, professional_id: me.id, reason: "care_team" })}
            >
              {t("patientFile.takeOn")}
            </Button>
          )}
        </div>
        <FileDetails patient={patient} />
      </div>
    </div>
  );
}
