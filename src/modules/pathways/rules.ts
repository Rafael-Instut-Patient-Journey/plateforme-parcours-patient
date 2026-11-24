import type { ReviewKind } from "@/generated/prisma/enums";
import { PATHWAY_CONFIG } from "./config";

const DAY = 86_400_000;

/** Score 0-100 of a scale questionnaire: mean of its 1-5 answers, rescaled (higher is better). */
export function scaleScore(answers: readonly (number | null)[]): number | null {
  const values = answers.filter((v): v is number => v !== null && v >= 1 && v <= 5);
  if (values.length === 0) return null;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.round(((mean - 1) / 4) * 100);
}

/** Date of the next coordination review after a review held on `date`. */
export function nextReviewDate(date: Date, config = PATHWAY_CONFIG): Date {
  return new Date(date.getTime() + config.reviewIntervalDays * DAY);
}

/** The kind of review the coordinator is most likely to hold now. */
export function suggestedReviewKind(
  pathway: { startedAt: Date | null; reviewKinds: readonly ReviewKind[] },
  now: Date,
  config = PATHWAY_CONFIG,
): ReviewKind {
  if (!pathway.startedAt || !pathway.reviewKinds.includes("INITIAL")) return "INITIAL";
  const finalDue = new Date(pathway.startedAt);
  finalDue.setMonth(finalDue.getMonth() + config.finalReviewAfterMonths);
  return now >= finalDue ? "FINAL" : "SUIVI";
}

/** Whether a review is due (or overdue) within the warning window. */
export function isReviewDue(
  nextReviewDueAt: Date | null,
  now: Date,
  config = PATHWAY_CONFIG,
): boolean {
  if (!nextReviewDueAt) return false;
  return nextReviewDueAt.getTime() - now.getTime() <= config.reviewDueSoonDays * DAY;
}

function atTime(day: Date, time: string): Date {
  const [h, m] = time.split(":").map(Number);
  const d = new Date(day);
  d.setHours(h, m, 0, 0);
  return d;
}

/** Upcoming day-hospital sessions (from tomorrow), over `weeks` weeks. */
export function hdjSessions(now: Date, weeks: number, config = PATHWAY_CONFIG): Date[] {
  const sessions: Date[] = [];
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  for (let i = 1; i <= weeks * 7; i++) {
    const d = new Date(day.getTime() + i * DAY);
    if (config.hdjWeekdays.includes(d.getDay())) sessions.push(atTime(d, config.hdjStartTime));
  }
  return sessions;
}

/** A valid session time: a configured weekday at the configured start time. */
export function isHdjSession(date: Date, config = PATHWAY_CONFIG): boolean {
  const [h, m] = config.hdjStartTime.split(":").map(Number);
  return (
    config.hdjWeekdays.includes(date.getDay()) && date.getHours() === h && date.getMinutes() === m
  );
}
