import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { PatientFilters } from "@/components/patients/patient-filters";
import { PatientTable } from "@/components/patients/patient-table";
import { cn } from "@/lib/utils";
import { requireRole } from "@/modules/auth/session";
import { patientFiltersSchema } from "@/modules/patients/schemas";
import { listPatients } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Patients" };

export default async function CoordinationPatientsPage({
  searchParams,
}: PageProps<"/coordination/patients">) {
  const user = await requireRole("COORDINATION");
  const params = await searchParams;
  const mine = params.referente === "1";
  const filters = patientFiltersSchema.parse({ q: params.q, institute: params.institut });
  const patients = await listPatients(user, {
    ...filters,
    coordinatorId: mine ? user.id : undefined,
  });

  return (
    <>
      <PageHeader
        title={mine ? "Mes patients référents" : "Patients"}
        description="Tous les patients des instituts Rafaël, Hartmann et Shaptal."
      />
      <div className="space-y-4">
        <nav aria-label="Périmètre" className="bg-muted flex w-fit rounded-lg p-1 text-sm">
          {(
            [
              [false, "Tous les patients", "/coordination/patients"],
              [true, "Mes patients référents", "/coordination/patients?referente=1"],
            ] as const
          ).map(([value, label, href]) => (
            <Link
              key={label}
              href={href}
              aria-current={mine === value ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 font-medium",
                mine === value
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </Link>
          ))}
        </nav>
        <PatientFilters
          basePath="/coordination/patients"
          q={filters.q}
          institute={filters.institute}
        />
        <PatientTable patients={patients} basePath="/coordination/patients" />
      </div>
    </>
  );
}
