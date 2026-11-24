import type { Metadata } from "next";
import { MeasureCharts } from "@/components/charts/measure-charts";
import { PathwayPanel } from "@/components/pathways/pathway-panel";
import { AppointmentHistory } from "@/components/patients/appointment-history";
import { listPatientAppointments } from "@/modules/appointments/service";
import { ownPatientId } from "@/modules/auth/guards";
import { requireRole } from "@/modules/auth/session";
import { listMeasures } from "@/modules/clinical/service";
import { getPatientPathway } from "@/modules/pathways/service";

export const metadata: Metadata = { title: "Mon parcours" };

export default async function PatientPathwayPage() {
  const user = await requireRole("PATIENT");
  const patientId = ownPatientId(user);
  const [pathway, measures, appointments] = await Promise.all([
    getPatientPathway(user, patientId),
    listMeasures(user, patientId),
    listPatientAppointments(user, patientId),
  ]);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Mon parcours</h1>
        <p className="text-muted-foreground">
          Vos objectifs, vos soins et votre suivi, construits avec votre coordinatrice.
        </p>
      </div>
      <PathwayPanel pathway={pathway} />
      <section aria-labelledby="measures-title" className="space-y-3">
        <h2 id="measures-title" className="font-semibold">
          Mon suivi
        </h2>
        <MeasureCharts
          measures={measures}
          emptyText="Aucune mesure n'a encore été enregistrée par l'équipe."
        />
      </section>
      <AppointmentHistory appointments={appointments} />
    </div>
  );
}
