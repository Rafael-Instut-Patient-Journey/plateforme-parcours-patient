import "server-only";
import type { CurrentUser } from "@/modules/auth/types";
import {
  listAbsenceChecks,
  listLostToFollowUpAlerts,
  recallCounts,
} from "@/modules/follow-up/service";
import { unreadMessageCount } from "@/modules/messages/service";
import { listPathways, pathwayOverview } from "@/modules/pathways/service";
import { listOwnAssignments } from "@/modules/questionnaires/service";
import { upcomingRctCount } from "@/modules/rct/service";
import { buildNotifications, type NotificationItem, type NotificationKey } from "./rules";

type Counts = Partial<Record<NotificationKey, number>>;

/** The counters of the notification bell, per profile (each service applies its rights). */
async function countsFor(user: CurrentUser): Promise<Counts> {
  switch (user.role) {
    case "PATIENT": {
      const [messages, assignments] = await Promise.all([
        unreadMessageCount(user),
        listOwnAssignments(user),
      ]);
      return {
        messages,
        questionnaires: assignments.filter((a) => a.status === "PENDING").length,
      };
    }
    case "SOIGNANT": {
      const [messages, absences, rct] = await Promise.all([
        unreadMessageCount(user),
        listAbsenceChecks(user),
        upcomingRctCount(user),
      ]);
      return { messages, absences: absences.length, rct };
    }
    case "COORDINATION": {
      const [messages, absences, rct, reviews, overview, lost] = await Promise.all([
        unreadMessageCount(user),
        listAbsenceChecks(user),
        upcomingRctCount(user),
        listPathways(user, { reviewDue: true, coordinatorId: user.id }),
        pathwayOverview(user),
        listLostToFollowUpAlerts(user),
      ]);
      return {
        messages,
        absences: absences.length,
        rct,
        reviews: reviews.length,
        referrals: overview.toTreat,
        lost: lost.length,
      };
    }
    case "SECRETARIAT": {
      const [overview, recalls] = await Promise.all([pathwayOverview(user), recallCounts(user)]);
      return { referrals: overview.toTreat, hdj: overview.hdjToSchedule, recalls: recalls.high };
    }
  }
}

export async function listNotifications(user: CurrentUser): Promise<NotificationItem[]> {
  return buildNotifications(user.role, await countsFor(user));
}
