import type { Metadata } from "next";
import { MeasureCharts } from "@/components/charts/measure-charts";
import { AppointmentHistory } from "@/components/patients/appointment-history";
import { listPatientAppointments } from "@/modules/appointments/service";
import { ownPatientId } from "@/modules/auth/guards";
import { requireRole } from "@/modules/auth/session";
import { listMeasures } from "@/modules/clinical/service";

export const metadata: Metadata = { title: "Mon suivi" };

export default async function PatientFollowUpPage() {
  const user = await requireRole("PATIENT");
  const patientId = ownPatientId(user);
  const [measures, appointments] = await Promise.all([
    listMeasures(user, patientId),
    listPatientAppointments(user, patientId),
  ]);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Mon suivi</h1>
        <p className="text-muted-foreground">
          Les mesures relevées par l&apos;équipe lors de vos consultations.
        </p>
      </div>
      <section aria-label="Mesures de suivi">
        <MeasureCharts
          measures={measures}
          emptyText="Aucune mesure n'a encore été enregistrée par l'équipe."
        />
      </section>
      <AppointmentHistory appointments={appointments} />
    </div>
  );
}
