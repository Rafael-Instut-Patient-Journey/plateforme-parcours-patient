import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PatientFilters } from "@/components/patients/patient-filters";
import { PatientTable } from "@/components/patients/patient-table";
import { requireRole } from "@/modules/auth/session";
import { patientFiltersSchema } from "@/modules/patients/schemas";
import { listPatients } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Mes patients" };

export default async function DoctorPatientsPage({ searchParams }: PageProps<"/medecin/patients">) {
  const user = await requireRole("MEDECIN");
  const params = await searchParams;
  const filters = patientFiltersSchema.parse({ q: params.q, institute: params.institut });
  const patients = await listPatients(user, filters);

  return (
    <>
      <PageHeader
        title="Mes patients"
        description="Patients dont vous êtes le médecin référent ou que vous avez reçus en consultation."
      />
      <div className="space-y-4">
        <PatientFilters basePath="/medecin/patients" q={filters.q} institute={filters.institute} />
        <PatientTable patients={patients} basePath="/medecin/patients" />
      </div>
    </>
  );
}
