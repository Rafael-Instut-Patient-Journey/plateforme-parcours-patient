import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  FileText,
  FolderOpen,
  Lock,
  NotebookPen,
  Pencil,
  Route,
} from "lucide-react";
import { NewAppointmentDialog } from "@/components/agenda/new-appointment-dialog";
import { CareTeamCard } from "@/components/care-team/care-team-card";
import { MeasureCharts } from "@/components/charts/measure-charts";
import { CharterCard } from "@/components/charter/charter-card";
import { ReportForm } from "@/components/clinical/report-form";
import { ScoreChip } from "@/components/clinical/score-chip";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { UploadDocumentDialog } from "@/components/documents/upload-document-dialog";
import { EmptyState } from "@/components/empty-state";
import { MeasureForm } from "@/components/doctor/measure-form";
import { VisitBanner } from "@/components/doctor/visit-banner";
import { PageHeader } from "@/components/page-header";
import { PathwayPanel } from "@/components/pathways/pathway-panel";
import { RctHistory } from "@/components/rct/rct-history";
import { AppointmentHistory } from "@/components/patients/appointment-history";
import { PatientIdentityCard } from "@/components/patients/patient-identity-card";
import { PatientQuestionnairesCard } from "@/components/questionnaires/patient-questionnaires-card";
import { SendQuestionnaireDialog } from "@/components/questionnaires/send-questionnaire-dialog";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSameDay, toDateParam } from "@/lib/dates";
import { formatDateTime } from "@/lib/format";
import { listPatientAppointments } from "@/modules/appointments/service";
import { DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import { listDoctors } from "@/modules/auth/service";
import type { CurrentUser } from "@/modules/auth/types";
import { listCareTeam } from "@/modules/care-team/service";
import { getCharter } from "@/modules/charter/service";
import { listMeasures, listNotes } from "@/modules/clinical/service";
import { listDocuments } from "@/modules/documents/service";
import { getPatientPathway } from "@/modules/pathways/service";
import { viewPatient } from "@/modules/patients/service";
import { patientRctHistory } from "@/modules/rct/service";
import {
  listPatientAssignments,
  listSendableQuestionnaires,
} from "@/modules/questionnaires/service";

/**
 * The clinical patient file shared by the soignant and coordination spaces:
 * identity, care team, charter, follow-up measures, reports, visits and
 * questionnaires. Calls `notFound()` for unknown or out-of-scope patients.
 */
export async function ClinicalPatientFile({
  user,
  patientId: id,
  basePath,
  backLabel,
}: {
  user: CurrentUser;
  patientId: string;
  /** Space prefix of the links, e.g. the soignant or coordination space. */
  basePath: string;
  backLabel: string;
}) {
  // Out-of-scope ids get the same answer as unknown ids (no information leak).
  const patient = await viewPatient(user, id);
  if (!patient) notFound();
  const coordination = user.role === "COORDINATION";

  const [
    appointments,
    measures,
    notes,
    assignments,
    sendable,
    careTeam,
    charter,
    practitioners,
    pathway,
    documents,
    concertations,
  ] = await Promise.all([
    listPatientAppointments(user, id),
    listMeasures(user, id),
    listNotes(user, id),
    listPatientAssignments(user, id),
    listSendableQuestionnaires(user),
    listCareTeam(user, id),
    getCharter(user, id),
    listDoctors(user),
    getPatientPathway(user, id),
    listDocuments(user, id),
    patientRctHistory(user, id),
  ]);
  const notesRestricted = user.role === "SOIGNANT" && !charter?.sharingConsent;
  const now = new Date();
  const todayVisit = appointments.find(
    (a) =>
      a.doctor.id === user.id &&
      isSameDay(a.startsAt, now) &&
      (a.status === "ARRIVED" || a.status === "IN_CONSULTATION"),
  );
  const archived = Boolean(patient.archivedAt);
  // A questionnaire sent right after the visit is linked to it (satisfaction after consultation).
  const latestVisitToday = appointments.find(
    (a) => a.doctor.id === user.id && isSameDay(a.startsAt, now) && a.status === "DONE",
  );

  return (
    <>
      <Link
        href={`${basePath}/patients`}
        className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {backLabel}
      </Link>
      <PageHeader
        title={`${patient.firstName} ${patient.lastName}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <InstituteBadge institute={patient.institute} />
            {archived ? (
              <Badge variant="outline" className="rounded-md">
                Archivé
              </Badge>
            ) : null}
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`${basePath}/patients/${patient.id}/modifier`}>
                <Pencil aria-hidden />
                Modifier la fiche
              </Link>
            </Button>
            <Button asChild>
              {/* Not prefetched: opening the report is an audited action. */}
              <Link href={`${basePath}/patients/${patient.id}/rapport`} prefetch={false}>
                <FileText aria-hidden />
                Rapport complet
              </Link>
            </Button>
          </>
        }
      />

      {todayVisit ? (
        <div className="mb-6">
          <VisitBanner
            appointmentId={todayVisit.id}
            status={todayVisit.status as "ARRIVED" | "IN_CONSULTATION"}
            since={(todayVisit.status === "ARRIVED"
              ? todayVisit.arrivedAt!
              : todayVisit.startedAt!
            ).toISOString()}
          />
        </div>
      ) : null}

      <div className="grid items-start gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <PatientIdentityCard patient={patient} />
          <CareTeamCard
            patientId={patient.id}
            coordinatorName={patient.coordinator?.name ?? null}
            members={careTeam}
            candidates={coordination ? practitioners : []}
            manage={coordination && !archived}
          />
          <CharterCard patientId={patient.id} charter={charter} manage={coordination} />
        </div>

        <Tabs defaultValue="parcours" className="min-w-0">
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="parcours">
              <Route aria-hidden />
              Parcours
            </TabsTrigger>
            <TabsTrigger value="suivi">
              <Activity aria-hidden />
              Suivi
            </TabsTrigger>
            <TabsTrigger value="notes">
              <NotebookPen aria-hidden />
              Comptes rendus ({notes.length})
            </TabsTrigger>
            <TabsTrigger value="documents">
              <FolderOpen aria-hidden />
              Documents ({documents.documents.length})
            </TabsTrigger>
            <TabsTrigger value="rdv">
              <CalendarClock aria-hidden />
              Rendez-vous
            </TabsTrigger>
            <TabsTrigger value="questionnaires">
              <ClipboardList aria-hidden />
              Questionnaires
            </TabsTrigger>
          </TabsList>

          <TabsContent value="parcours" className="space-y-6 pt-2">
            <PathwayPanel pathway={pathway} />
            <RctHistory items={concertations} />
          </TabsContent>

          <TabsContent value="suivi" className="space-y-4 pt-2">
            {archived ? null : <MeasureForm patientId={patient.id} />}
            <MeasureCharts measures={measures} />
          </TabsContent>

          <TabsContent value="notes" className="space-y-6 pt-2">
            {archived ? null : (
              <div className="bg-card rounded-xl border p-4">
                <ReportForm
                  patientId={patient.id}
                  appointmentId={todayVisit?.status === "IN_CONSULTATION" ? todayVisit.id : null}
                  defaultDiscipline={
                    practitioners.find((p) => p.id === user.id)?.discipline ?? null
                  }
                />
              </div>
            )}
            {notesRestricted ? (
              <p className="text-muted-foreground flex gap-2 rounded-lg border border-dashed p-3 text-sm">
                <Lock className="size-4 shrink-0" aria-hidden />
                Le patient n&apos;a pas consenti au partage des comptes rendus entre soignants :
                seuls les vôtres (et leurs scores) sont affichés.
              </p>
            ) : null}
            {notes.length === 0 ? (
              <EmptyState compact icon={NotebookPen} title="Aucun compte rendu" />
            ) : (
              <ol className="space-y-3">
                {notes.map((note) => (
                  <li key={note.id} className="bg-card rounded-xl border p-4">
                    <p className="text-muted-foreground mb-1 flex flex-wrap items-center gap-2 text-xs">
                      {note.discipline ? (
                        <Badge variant="secondary" className="rounded-md">
                          {DISCIPLINE_LABELS[note.discipline]}
                        </Badge>
                      ) : null}
                      {formatDateTime(note.createdAt)} · {note.doctor.name}
                    </p>
                    <p className="text-sm whitespace-pre-line">{note.content}</p>
                    {note.scores.length > 0 ? (
                      <p className="mt-2 flex flex-wrap gap-1.5" aria-label="Scores">
                        {note.scores.map((score) => (
                          <ScoreChip key={score.id} type={score.type} value={score.value} />
                        ))}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ol>
            )}
          </TabsContent>

          <TabsContent value="documents" className="pt-2">
            <DocumentsPanel
              documents={documents.documents}
              canOpen={documents.canOpen}
              action={
                archived ? null : (
                  <UploadDocumentDialog
                    patientId={patient.id}
                    patientName={`${patient.firstName} ${patient.lastName}`}
                  />
                )
              }
            />
          </TabsContent>

          <TabsContent value="rdv" className="pt-2">
            <AppointmentHistory
              appointments={appointments}
              action={
                archived ? null : (
                  <NewAppointmentDialog
                    patients={[patient]}
                    doctors={
                      coordination ? practitioners : practitioners.filter((d) => d.id === user.id)
                    }
                    defaultDate={toDateParam(now)}
                    defaultPatientId={patient.id}
                    triggerLabel="Planifier"
                  />
                )
              }
            />
          </TabsContent>

          <TabsContent value="questionnaires" className="pt-2">
            <PatientQuestionnairesCard
              assignments={assignments}
              responseHref={(assignmentId) =>
                `${basePath}/patients/${patient.id}/questionnaires/${assignmentId}`
              }
              action={
                archived ? null : (
                  <SendQuestionnaireDialog
                    patientId={patient.id}
                    patientName={`${patient.firstName} ${patient.lastName}`}
                    questionnaires={sendable}
                    appointmentId={todayVisit?.id ?? latestVisitToday?.id ?? null}
                  />
                )
              }
            />
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}
