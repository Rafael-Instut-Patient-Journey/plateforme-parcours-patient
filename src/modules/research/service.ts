import "server-only";
import { attendanceCounts } from "@/modules/appointments/queries";
import { recordAudit } from "@/modules/audit/service";
import { assertCan } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { researchConsentCounts, researchConsentingPatientIds } from "@/modules/charter/service";
import { measureFirstLast } from "@/modules/clinical/service";
import { researchPathwayFacts } from "@/modules/pathways/service";
import { researchDemographics } from "@/modules/patients/service";
import { RESEARCH_HEADER, RESEARCH_MEASURES, researchRow } from "./rows";

/** The key of the pseudonyms; never written in the code (PLAN.md §12). */
function pseudonymKey(): string {
  const key = process.env.RESEARCH_PSEUDONYM_KEY ?? process.env.AUTH_SECRET;
  if (!key) throw new Error("RESEARCH_PSEUDONYM_KEY (ou AUTH_SECRET) doit être défini.");
  return key;
}

/** Size of the research cohort, for the export page. */
export async function researchCohort(user: CurrentUser) {
  assertCan(user, "research:export");
  return researchConsentCounts();
}

/**
 * The anonymised research export (coordination only, audited): patients who
 * consented to research in the charter, pseudonymised, without identity.
 */
export async function researchExport(user: CurrentUser, now: Date = new Date()) {
  assertCan(user, "research:export");
  const ids = await researchConsentingPatientIds();
  const [patients, pathways, attendance, measures] = await Promise.all([
    researchDemographics(ids),
    researchPathwayFacts(ids),
    attendanceCounts(ids),
    measureFirstLast(ids, RESEARCH_MEASURES),
  ]);
  const key = pseudonymKey();
  const rows = patients
    .map((patient) =>
      researchRow(
        {
          patient,
          pathway: pathways.get(patient.id),
          attendance: attendance.get(patient.id) ?? { done: 0, noShow: 0 },
          measures: measures.get(patient.id) ?? new Map(),
        },
        key,
        now,
      ),
    )
    // Sorted by pseudonym: the row order says nothing about the records.
    .sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  await recordAudit(user, "RESEARCH_EXPORT", "Research");
  return { header: RESEARCH_HEADER, rows };
}
