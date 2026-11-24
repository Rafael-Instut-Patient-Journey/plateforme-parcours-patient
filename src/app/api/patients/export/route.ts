import type { NextRequest } from "next/server";
import { withApiUser } from "@/lib/api";
import { csvResponse, toCsv } from "@/lib/csv";
import { toDateParam } from "@/lib/dates";
import { formatBirthDate } from "@/lib/format";
import { INSTITUTE_LABELS } from "@/lib/labels";
import { patientFiltersSchema } from "@/modules/patients/schemas";
import { exportPatients } from "@/modules/patients/service";

export const dynamic = "force-dynamic";

/** The patient list, with the same filters as the CRM screen (secretariat only, audited). */
export async function GET(request: NextRequest) {
  return withApiUser("patients:export", async (user) => {
    const params = request.nextUrl.searchParams;
    const filters = patientFiltersSchema.parse({
      q: params.get("q") ?? undefined,
      institute: params.get("institut") ?? undefined,
      archived: params.get("archives") === "1",
    });
    const patients = await exportPatients(user, filters);
    const csv = toCsv(
      [
        "Nom",
        "Prénom",
        "Date de naissance",
        "Institut",
        "Coordinatrice référente",
        "Téléphone",
        "E-mail",
      ],
      patients.map((p) => [
        p.lastName,
        p.firstName,
        formatBirthDate(p.birthDate),
        INSTITUTE_LABELS[p.institute],
        p.coordinator?.name,
        p.phone,
        p.email,
      ]),
    );
    return csvResponse(`patients-${toDateParam(new Date())}.csv`, csv);
  });
}
