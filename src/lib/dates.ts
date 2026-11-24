/**
 * Calendar-day helpers in the server's local time zone. The app container runs
 * with TZ=Europe/Paris (docker-compose.yml), so "local" is the institute's day.
 */

const DATE_PARAM = /^(\d{4})-(\d{2})-(\d{2})$/;

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Day range [start, end) for a YYYY-MM-DD string, or today when invalid/missing. */
export function dayRange(param?: string | null, now: Date = new Date()) {
  const start = parseDateParam(param) ?? startOfDay(now);
  return { start, end: addDays(start, 1) };
}

export function parseDateParam(param?: string | null): Date | null {
  const match = param ? DATE_PARAM.exec(param) : null;
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
    ? date
    : null;
}

export function toDateParam(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function isSameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

/** Combines a YYYY-MM-DD day and an HH:MM time into a local Date. */
export function combineDateTime(day: string, time: string): Date | null {
  const date = parseDateParam(day);
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!date || !match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  date.setHours(hours, minutes, 0, 0);
  return date;
}

/** Monday 00:00 of the week containing the date (local time). */
export function startOfWeek(date: Date): Date {
  const d = startOfDay(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}
