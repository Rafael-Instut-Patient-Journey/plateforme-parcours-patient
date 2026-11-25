import "server-only";
import { visitFacts } from "@/modules/appointments/queries";
import { assertCan } from "@/modules/auth/guards";
import { can } from "@/modules/auth/permissions";
import type { CurrentUser } from "@/modules/auth/types";
import { monthRange } from "@/modules/dashboard/aggregate";
import { recallFacts } from "@/modules/follow-up/queries";
import { pathwayFacts, referralFacts } from "@/modules/pathways/service";
import {
  activityByDiscipline,
  noShowByMonth,
  noShowRate,
  pathwayIndicators,
  recallIndicators,
  referralIndicators,
} from "./aggregate";

/** The window of the indicators: the current month and the five before it. */
export function indicatorWindow(now: Date, months = 6) {
  const since = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  return { since, months: monthRange(since, now) };
}

/**
 * Pathway indicators for the coordination and the secretariat. Outcome
 * indicators built on clinical data (quality of life) are only computed for
 * the profiles who read clinical data.
 */
export async function getPathwayIndicators(user: CurrentUser, now: Date = new Date()) {
  assertCan(user, "analytics:read");
  const { since, months } = indicatorWindow(now);
  const clinical = can(user.role, "clinical:read");
  const [referrals, pathways, visits, recalls] = await Promise.all([
    referralFacts(),
    pathwayFacts(),
    visitFacts(since),
    recallFacts(),
  ]);
  const pathwayStats = pathwayIndicators(pathways);
  return {
    since,
    referrals: referralIndicators(referrals, since, now),
    pathways: {
      ...pathwayStats,
      qualityOfLife: clinical ? pathwayStats.qualityOfLife : null,
    },
    attendance: {
      noShowRate: noShowRate(visits, since, now),
      byMonth: noShowByMonth(visits, months, now),
      byDiscipline: activityByDiscipline(visits, since, now),
    },
    recalls: recallIndicators(recalls, since),
  };
}

export type PathwayIndicators = Awaited<ReturnType<typeof getPathwayIndicators>>;
