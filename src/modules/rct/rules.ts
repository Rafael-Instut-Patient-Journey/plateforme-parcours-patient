import { PATHWAY_CONFIG } from "@/modules/pathways/config";

const MINUTE = 60_000;

/**
 * The upcoming weekly meeting: this week's (Thursday 12:30 by default) until
 * it is over, then next week's.
 */
export function upcomingRctDate(now: Date, config = PATHWAY_CONFIG): Date {
  const [hours, minutes] = config.rctTime.split(":").map(Number);
  const date = new Date(now);
  date.setHours(hours, minutes, 0, 0);
  date.setDate(date.getDate() + ((config.rctWeekday - date.getDay() + 7) % 7));
  if (date.getTime() + config.rctDurationMinutes * MINUTE <= now.getTime()) {
    date.setDate(date.getDate() + 7);
  }
  return date;
}

/** Whether a meeting has started (decisions are then expected). */
export function rctStarted(date: Date, now: Date): boolean {
  return date.getTime() <= now.getTime();
}
