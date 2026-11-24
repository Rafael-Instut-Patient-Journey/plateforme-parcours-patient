import type { Metadata } from "next";
import { CareTeamCard } from "@/components/care-team/care-team-card";
import { CharterCard } from "@/components/charter/charter-card";
import { Info } from "lucide-react";
import { PatientIdentityCard } from "@/components/patients/patient-identity-card";
import { requireRole } from "@/modules/auth/session";
import { getOwnPatient } from "@/modules/patients/service";
import { listCareTeam } from "@/modules/care-team/service";
import { getCharter } from "@/modules/charter/service";

export const metadata: Metadata = { title: "Mon profil" };

export default async function PatientProfilePage() {
  const user = await requireRole("PATIENT");
  const patient = await getOwnPatient(user);
  const [careTeam, charter] = await Promise.all([
    listCareTeam(user, patient.id),
    getCharter(user, patient.id),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Mon profil</h1>
        <p className="text-muted-foreground">
          {patient.firstName} {patient.lastName}
        </p>
      </div>
      <PatientIdentityCard patient={patient} />
      <CareTeamCard
        patientId={patient.id}
        coordinatorName={patient.coordinator?.name ?? null}
        members={careTeam}
      />
      <CharterCard patientId={patient.id} charter={charter} />
      <p className="text-muted-foreground flex gap-2 rounded-xl border border-dashed p-4 text-sm">
        <Info className="size-5 shrink-0" aria-hidden />
        Pour modifier vos coordonnées, adressez-vous au secrétariat lors de votre prochaine visite
        ou par téléphone.
      </p>
    </div>
  );
}
