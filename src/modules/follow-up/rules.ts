import { PATHWAY_CONFIG } from "@/modules/pathways/config";
import type { PriorityLevel } from "./labels";

const DAY = 86_400_000;

/** What the platform knows about a patient's attendance (no identity). */
export type AttendanceFacts = {
  /** Absences without notice since the last attended visit. */
  consecutiveNoShows: number;
  lastVisitAt: Date | null;
  hasUpcoming: boolean;
};

export type RecallFacts = AttendanceFacts & {
  openedAt: Date;
  /** Attempts that did not reach the patient (message left, no answer). */
  failedAttempts: number;
  /** An urgent request, or a day hospital not yet scheduled. */
  urgent: boolean;
};

const daysBetween = (from: Date, to: Date) => Math.floor((to.getTime() - from.getTime()) / DAY);

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * Automatic priority of a patient to call back (meeting idea of 19/11):
 * repeated absences, unanswered calls, no next appointment, long without a
 * visit, urgency and waiting time each add to the score. The reasons are
 * shown next to the priority so that the order can be understood.
 */
export function recallPriority(
  facts: RecallFacts,
  now: Date,
): { score: number; level: PriorityLevel; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];
  if (facts.consecutiveNoShows > 0) {
    score += 3 * Math.min(facts.consecutiveNoShows, 2);
    reasons.push(plural(facts.consecutiveNoShows, "absence") + " sans prévenir");
  }
  if (facts.failedAttempts > 0) {
    score += 2 * Math.min(facts.failedAttempts, 3);
    reasons.push(plural(facts.failedAttempts, "tentative") + " sans réponse");
  }
  if (!facts.hasUpcoming) {
    score += 3;
    reasons.push("aucun rendez-vous prévu");
  }
  if (facts.lastVisitAt) {
    const days = daysBetween(facts.lastVisitAt, now);
    if (days >= 45) {
      score += days >= PATHWAY_CONFIG.lostDaysWithoutVisit ? 4 : 2;
      reasons.push(`${days} jours sans venue`);
    }
  }
  if (facts.urgent) {
    score += 3;
    reasons.push("demande urgente");
  }
  const waiting = daysBetween(facts.openedAt, now);
  if (waiting >= 7) {
    score += Math.min(Math.floor(waiting / 7), 3);
    reasons.push(`à rappeler depuis ${waiting} jours`);
  }
  const level: PriorityLevel = score >= 9 ? "HAUTE" : score >= 5 ? "MOYENNE" : "BASSE";
  return { score, level, reasons };
}

/**
 * Signals that a patient may be lost to follow-up (thresholds to confirm with
 * the Institute, PLAN.md §14.4). An empty list means no alert; the decision
 * stays with the coordinator.
 */
export function lostToFollowUpSignals(
  facts: AttendanceFacts & { failedAttempts: number },
  now: Date,
  config = PATHWAY_CONFIG,
): string[] {
  const signals: string[] = [];
  if (facts.consecutiveNoShows >= config.lostConsecutiveNoShows) {
    signals.push(`${facts.consecutiveNoShows} absences consécutives sans prévenir`);
  }
  if (facts.failedAttempts >= config.lostFailedAttempts) {
    signals.push(`${facts.failedAttempts} tentatives de rappel sans réponse`);
  }
  if (!facts.hasUpcoming && facts.lastVisitAt) {
    const days = daysBetween(facts.lastVisitAt, now);
    if (days >= config.lostDaysWithoutVisit) {
      signals.push(`${days} jours sans venue et aucun rendez-vous prévu`);
    }
  }
  return signals;
}
