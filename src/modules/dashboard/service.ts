import "server-only";
import { z } from "zod";
import { startOfDay } from "@/lib/dates";
import { INSTITUTES } from "@/lib/labels";
import { waitFacts } from "@/modules/appointments/queries";
import { assertCan } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { assignmentFacts, responseFacts } from "@/modules/questionnaires/queries";
import {
  MIN_SAMPLE,
  averageWait,
  compareInstitutes,
  dimensionBreakdown,
  filterFacts,
  monthRange,
  monthlySeries,
  nps,
  recentComments,
  responseRate,
  satisfaction,
  type DashboardFilters,
} from "./aggregate";

export const PERIODS = {
  "30j": { label: "30 jours", days: 30 },
  "90j": { label: "3 mois", days: 91 },
  "6m": { label: "6 mois", days: 183 },
  "12m": { label: "12 mois", days: 365 },
} as const;

export type PeriodKey = keyof typeof PERIODS;

export const dashboardQuerySchema = z.object({
  period: z.enum(Object.keys(PERIODS) as [PeriodKey, ...PeriodKey[]]).catch("6m"),
  institute: z.enum(INSTITUTES).optional().catch(undefined),
  doctorId: z.string().min(1).max(64).optional().catch(undefined),
});

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;

/**
 * Aggregated patient-experience indicators. Read-only, no patient identity.
 * A doctor always gets the view limited to their patients (RBAC layer 3),
 * whatever doctor id is requested.
 */
export async function getDashboard(user: CurrentUser, rawQuery: unknown, now: Date = new Date()) {
  assertCan(user, "dashboard:read");
  const query = dashboardQuerySchema.parse(rawQuery ?? {});
  const filters: DashboardFilters = {
    institute: query.institute,
    doctorId: user.role === "SOIGNANT" ? user.id : query.doctorId,
  };
  const from = startOfDay(new Date(now.getTime() - PERIODS[query.period].days * 86_400_000));
  const range = { from, to: new Date(now.getTime() + 1) };

  const [responses, assignments, waits] = await Promise.all([
    responseFacts(range),
    assignmentFacts(range),
    waitFacts(range),
  ]);

  const scoped = {
    responses: filterFacts(responses, filters),
    assignments: filterFacts(assignments, filters),
    waits: filterFacts(waits, filters),
  };
  // The institute comparison ignores the institute filter (it compares both).
  const byDoctor = { doctorId: filters.doctorId };

  return {
    query,
    filters,
    range,
    threshold: MIN_SAMPLE,
    kpis: {
      responses: scoped.responses.length,
      satisfaction: satisfaction(scoped.responses),
      nps: nps(scoped.responses),
      responseRate: responseRate(scoped.assignments),
      wait: averageWait(scoped.waits),
    },
    monthly: monthlySeries(scoped.responses, monthRange(from, now)),
    dimensions: dimensionBreakdown(scoped.responses),
    institutes: compareInstitutes(
      filterFacts(responses, byDoctor),
      filterFacts(assignments, byDoctor),
      filterFacts(waits, byDoctor),
    ),
    comments: recentComments(scoped.responses),
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboard>>;
