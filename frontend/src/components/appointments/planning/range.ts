// The shared planning's periods: which days each view covers and how to step between them.
import { addDays, mondayOf } from "../../../lib/time";

export type PlanningView = "day" | "week" | "month" | "year";
export const VIEWS: PlanningView[] = ["day", "week", "month", "year"];

/** "2026-12-03" → the first of its month, "2026-12-01". */
export function firstOfMonth(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/** Days between two "YYYY-MM-DD" dates, `to` excluded. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

/** The same day `months` months later, kept inside the target month (31 Jan + 1 → 28 or 29 Feb). */
export function addMonths(day: string, months: number): string {
  const [year, month, date] = day.split("-").map(Number);
  const target = new Date(Date.UTC(year, month - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date, last));
  return target.toISOString().slice(0, 10);
}

/** The days a view shows around `anchor`, and the range to ask the API for. */
export function periodOf(view: PlanningView, anchor: string): { start: string; days: number } {
  switch (view) {
    case "day":
      return { start: anchor, days: 1 };
    case "week":
      return { start: mondayOf(anchor), days: 7 };
    case "month": {
      // Whole weeks, Monday to Sunday, around the month: the grid's six rows at most.
      const first = firstOfMonth(anchor);
      const start = mondayOf(first);
      const end = mondayOf(addDays(addMonths(first, 1), 6));
      return { start, days: daysBetween(start, end) };
    }
    case "year": {
      const start = `${anchor.slice(0, 4)}-01-01`;
      return { start, days: daysBetween(start, `${Number(anchor.slice(0, 4)) + 1}-01-01`) };
    }
  }
}

/** The anchor one period earlier (-1) or later (+1). */
export function step(view: PlanningView, anchor: string, direction: 1 | -1): string {
  switch (view) {
    case "day":
      return addDays(anchor, direction);
    case "week":
      return addDays(anchor, 7 * direction);
    case "month":
      return addMonths(anchor, direction);
    case "year":
      return addMonths(anchor, 12 * direction);
  }
}

/** Every day of a period, in order. */
export function daysOf(start: string, days: number): string[] {
  return Array.from({ length: days }, (_, i) => addDays(start, i));
}
