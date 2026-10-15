import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CalendarClock,
  ClipboardList,
  FileText,
  NotebookPen,
  Pencil,
} from "lucide-react";
import { MeasureCharts } from "@/components/charts/measure-charts";
import { EmptyState } from "@/components/empty-state";
import { MeasureForm } from "@/components/doctor/measure-form";
import { NoteForm } from "@/components/doctor/note-form";
import { VisitBanner } from "@/components/doctor/visit-banner";
import { PageHeader } from "@/components/page-header";
import { AppointmentHistory } from "@/components/patients/appointment-history";
import { PatientIdentityCard } from "@/components/patients/patient-identity-card";
import { PatientQuestionnairesCard } from "@/components/questionnaires/patient-questionnaires-card";
import { SendQuestionnaireDialog } from "@/components/questionnaires/send-questionnaire-dialog";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSameDay } from "@/lib/dates";
import { formatDateTime } from "@/lib/format";
import { listPatientAppointments } from "@/modules/appointments/service";
import { requireRole } from "@/modules/auth/session";
import { listMeasures, listNotes } from "@/modules/clinical/service";
import { viewPatient } from "@/modules/patients/service";
import {
  listPatientAssignments,
  listSendableQuestionnaires,
} from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Fiche patient" };

export default async function DoctorPatientPage({ params }: PageProps<"/medecin/patients/[id]">) {
  const user = await requireRole("MEDECIN");
  const { id } = await params;
  // Out-of-scope ids get the same answer as unknown ids (no information leak).
  const patient = await viewPatient(user, id);
  if (!patient) notFound();

  const [appointments, measures, notes, assignments, sendable] = await Promise.all([
    listPatientAppointments(user, id),
    listMeasures(user, id),
    listNotes(user, id),
    listPatientAssignments(user, id),
    listSendableQuestionnaires(user),
  ]);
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
        href="/medecin/patients"
        className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Mes patients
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
              <Link href={`/medecin/patients/${patient.id}/modifier`}>
                <Pencil aria-hidden />
                Modifier la fiche
              </Link>
            </Button>
            <Button asChild>
              {/* Not prefetched: opening the report is an audited action. */}
              <Link href={`/medecin/patients/${patient.id}/rapport`} prefetch={false}>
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
        <PatientIdentityCard patient={patient} />

        <Tabs defaultValue="suivi" className="min-w-0">
          <TabsList>
            <TabsTrigger value="suivi">
              <Activity aria-hidden />
              Suivi
            </TabsTrigger>
            <TabsTrigger value="notes">
              <NotebookPen aria-hidden />
              Notes ({notes.length})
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

          <TabsContent value="suivi" className="space-y-4 pt-2">
            {archived ? null : <MeasureForm patientId={patient.id} />}
            <MeasureCharts measures={measures} />
          </TabsContent>

          <TabsContent value="notes" className="space-y-6 pt-2">
            {archived ? null : (
              <div className="bg-card rounded-xl border p-4">
                <NoteForm
                  patientId={patient.id}
                  appointmentId={todayVisit?.status === "IN_CONSULTATION" ? todayVisit.id : null}
                />
              </div>
            )}
            {notes.length === 0 ? (
              <EmptyState compact icon={NotebookPen} title="Aucune note de consultation" />
            ) : (
              <ol className="space-y-3">
                {notes.map((note) => (
                  <li key={note.id} className="bg-card rounded-xl border p-4">
                    <p className="text-muted-foreground mb-1 text-xs">
                      {formatDateTime(note.createdAt)} · {note.doctor.name}
                    </p>
                    <p className="text-sm whitespace-pre-line">{note.content}</p>
                  </li>
                ))}
              </ol>
            )}
          </TabsContent>

          <TabsContent value="rdv" className="pt-2">
            <AppointmentHistory appointments={appointments} />
          </TabsContent>

          <TabsContent value="questionnaires" className="pt-2">
            <PatientQuestionnairesCard
              assignments={assignments}
              responseHref={(assignmentId) =>
                `/medecin/patients/${patient.id}/questionnaires/${assignmentId}`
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
