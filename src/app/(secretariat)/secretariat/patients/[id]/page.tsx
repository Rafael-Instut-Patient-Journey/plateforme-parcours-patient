import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Pencil } from "lucide-react";
import { NewAppointmentDialog } from "@/components/agenda/new-appointment-dialog";
import { PatientAccessHistory } from "@/components/audit/patient-access-history";
import { CareTeamCard } from "@/components/care-team/care-team-card";
import { CharterCard } from "@/components/charter/charter-card";
import { DocumentsPanel } from "@/components/documents/documents-panel";
import { UploadDocumentDialog } from "@/components/documents/upload-document-dialog";
import { PageHeader } from "@/components/page-header";
import { PathwayPanel } from "@/components/pathways/pathway-panel";
import { AppointmentHistory } from "@/components/patients/appointment-history";
import { ArchiveButton } from "@/components/patients/archive-button";
import { PatientIdentityCard } from "@/components/patients/patient-identity-card";
import { PatientQuestionnairesCard } from "@/components/questionnaires/patient-questionnaires-card";
import { SendQuestionnaireDialog } from "@/components/questionnaires/send-questionnaire-dialog";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toDateParam } from "@/lib/dates";
import { listPatientAppointments } from "@/modules/appointments/service";
import { listPatientAudit } from "@/modules/audit/service";
import { listDoctors } from "@/modules/auth/service";
import { requireRole } from "@/modules/auth/session";
import { listCareTeam } from "@/modules/care-team/service";
import { getCharter } from "@/modules/charter/service";
import { listDocuments } from "@/modules/documents/service";
import { getPatientPathway } from "@/modules/pathways/service";
import { listPatientOptions, viewPatient } from "@/modules/patients/service";
import {
  listPatientAssignments,
  listSendableQuestionnaires,
} from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Fiche patient" };

export default async function SecretariatPatientPage({
  params,
}: PageProps<"/secretariat/patients/[id]">) {
  const user = await requireRole("SECRETARIAT");
  const { id } = await params;
  const patient = await viewPatient(user, id);
  if (!patient) notFound();

  const [
    appointments,
    doctors,
    patientOptions,
    assignments,
    sendable,
    accesses,
    careTeam,
    charter,
    pathway,
    documents,
  ] = await Promise.all([
    listPatientAppointments(user, id),
    listDoctors(user),
    listPatientOptions(user),
    listPatientAssignments(user, id),
    listSendableQuestionnaires(user),
    listPatientAudit(user, id),
    listCareTeam(user, id),
    getCharter(user, id),
    getPatientPathway(user, id),
    listDocuments(user, id),
  ]);
  const name = `${patient.firstName} ${patient.lastName}`;

  return (
    <>
      <Link
        href="/secretariat/patients"
        className="text-muted-foreground mb-3 inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Patients
      </Link>
      <PageHeader
        title={name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <InstituteBadge institute={patient.institute} />
            {patient.archivedAt ? (
              <Badge variant="outline" className="rounded-md">
                Archivé
              </Badge>
            ) : null}
          </span>
        }
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/secretariat/patients/${patient.id}/modifier`}>
                <Pencil aria-hidden />
                Modifier
              </Link>
            </Button>
            <ArchiveButton
              patientId={patient.id}
              patientName={name}
              archived={Boolean(patient.archivedAt)}
            />
          </>
        }
      />

      <div className="grid items-start gap-6 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <div className="space-y-4">
          <PatientIdentityCard patient={patient} />
          <CareTeamCard
            patientId={patient.id}
            coordinatorName={patient.coordinator?.name ?? null}
            members={careTeam}
          />
          <CharterCard patientId={patient.id} charter={charter} />
          <p className="text-muted-foreground flex gap-2 rounded-lg border border-dashed p-3 text-xs">
            <Lock className="size-4 shrink-0" aria-hidden />
            Les mesures, comptes rendus et documents médicaux ne sont visibles que par l&apos;équipe
            de soin et la coordination.
          </p>
          <PatientAccessHistory entries={accesses} />
        </div>
        <div className="min-w-0 space-y-6">
          <PathwayPanel pathway={pathway} />
          <section aria-labelledby="documents-title" className="space-y-3">
            <div>
              <h2 id="documents-title" className="font-semibold">
                Documents déposés par le secrétariat
              </h2>
              <p className="text-muted-foreground text-sm">
                Le contenu des documents n&apos;est consultable que par l&apos;équipe de soin et la
                coordination.
              </p>
            </div>
            <DocumentsPanel
              documents={documents.documents}
              canOpen={documents.canOpen}
              action={
                patient.archivedAt ? null : (
                  <UploadDocumentDialog
                    patientId={patient.id}
                    patientName={name}
                    defaultKind="DOSSIER_INITIAL"
                  />
                )
              }
            />
          </section>
          <AppointmentHistory
            appointments={appointments}
            action={
              patient.archivedAt ? null : (
                <NewAppointmentDialog
                  patients={patientOptions}
                  doctors={doctors}
                  defaultDate={toDateParam(new Date())}
                  defaultPatientId={patient.id}
                  triggerLabel="Planifier"
                />
              )
            }
          />
          <PatientQuestionnairesCard
            assignments={assignments}
            responseHref={(assignmentId, questionnaireId) =>
              `/secretariat/questionnaires/${questionnaireId}/reponses/${assignmentId}`
            }
            action={
              patient.archivedAt ? null : (
                <SendQuestionnaireDialog
                  patientId={patient.id}
                  patientName={name}
                  questionnaires={sendable}
                />
              )
            }
          />
        </div>
      </div>
    </>
  );
}
