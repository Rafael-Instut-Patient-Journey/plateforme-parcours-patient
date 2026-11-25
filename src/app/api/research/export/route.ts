import { withApiUser } from "@/lib/api";
import { csvResponse, toCsv } from "@/lib/csv";
import { toDateParam } from "@/lib/dates";
import { researchExport } from "@/modules/research/service";

export const dynamic = "force-dynamic";

/** Anonymised export of the consenting patients (coordination only, audited). */
export async function GET() {
  return withApiUser("research:export", async (user) => {
    const { header, rows } = await researchExport(user);
    return csvResponse(`export-recherche-${toDateParam(new Date())}.csv`, toCsv(header, rows));
  });
}
