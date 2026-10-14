import type { Metadata } from "next";
import Link from "next/link";
import { Download, UserPlus } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { PatientFilters } from "@/components/patients/patient-filters";
import { PatientTable } from "@/components/patients/patient-table";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/modules/auth/session";
import { patientFiltersSchema, type PatientFilters as Filters } from "@/modules/patients/schemas";
import { listPatients } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Patients" };

/** Same filters as the screen, so the export matches what is displayed. */
function exportQuery(filters: Filters): string {
  const params = new URLSearchParams();
  if (filters.q) params.set("q", filters.q);
  if (filters.institute) params.set("institut", filters.institute);
  if (filters.archived) params.set("archives", "1");
  const query = params.toString();
  return query ? `?${query}` : "";
}

export default async function SecretariatPatientsPage({
  searchParams,
}: PageProps<"/secretariat/patients">) {
  const user = await requireRole("SECRETARIAT");
  const params = await searchParams;
  const filters = patientFiltersSchema.parse({
    q: params.q,
    institute: params.institut,
    archived: params.archives === "1",
  });
  const patients = await listPatients(user, filters);

  return (
    <>
      <PageHeader
        title={filters.archived ? "Patients archivés" : "Patients"}
        description="Fichier patients des instituts Rafaël et Hartmann."
        actions={
          <>
            <Button asChild variant="outline">
              <a href={`/api/patients/export${exportQuery(filters)}`} download>
                <Download aria-hidden />
                Exporter (CSV)
              </a>
            </Button>
            <Button asChild>
              <Link href="/secretariat/patients/nouveau">
                <UserPlus aria-hidden />
                Nouveau patient
              </Link>
            </Button>
          </>
        }
      />
      <div className="space-y-4">
        <PatientFilters
          basePath="/secretariat/patients"
          q={filters.q}
          institute={filters.institute}
          archived={filters.archived}
          showArchivedToggle
        />
        <PatientTable patients={patients} basePath="/secretariat/patients" />
      </div>
    </>
  );
}
