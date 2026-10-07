/** Display helpers. Every date is shown in the institute's time zone. */

const TZ = "Europe/Paris";
const LOCALE = "fr-FR";

const timeFormat = new Intl.DateTimeFormat(LOCALE, {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TZ,
});
const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: TZ,
});
const shortDateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: TZ,
});
const longDayFormat = new Intl.DateTimeFormat(LOCALE, {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: TZ,
});
const monthFormat = new Intl.DateTimeFormat(LOCALE, {
  month: "short",
  year: "2-digit",
  timeZone: TZ,
});
// Birth dates are stored as calendar dates (UTC midnight): never shift them.
const birthDateFormat = new Intl.DateTimeFormat(LOCALE, {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});

type DateInput = Date | string | number;
const toDate = (value: DateInput) => (value instanceof Date ? value : new Date(value));

export const formatTime = (value: DateInput) => timeFormat.format(toDate(value));
export const formatDate = (value: DateInput) => dateFormat.format(toDate(value));
export const formatShortDate = (value: DateInput) => shortDateFormat.format(toDate(value));
export const formatDayLong = (value: DateInput) => longDayFormat.format(toDate(value));
export const formatMonth = (value: DateInput) => monthFormat.format(toDate(value));
export const formatBirthDate = (value: DateInput) => birthDateFormat.format(toDate(value));

export function formatDateTime(value: DateInput): string {
  return `${formatShortDate(value)} à ${formatTime(value)}`;
}

/** "8 min", "1 h", "1 h 05". */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest === 0 ? `${hours} h` : `${hours} h ${String(rest).padStart(2, "0")}`;
}

export function minutesBetween(from: DateInput, to: DateInput): number {
  return Math.max(0, Math.round((toDate(to).getTime() - toDate(from).getTime()) / 60_000));
}

export function ageFrom(birthDate: DateInput, now: Date = new Date()): number {
  const birth = toDate(birthDate);
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    now.getUTCMonth() < birth.getUTCMonth() ||
    (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age--;
  return age;
}

export function formatNumber(value: number, fractionDigits = 1): string {
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatPercent(ratio: number): string {
  return new Intl.NumberFormat(LOCALE, { style: "percent", maximumFractionDigits: 0 }).format(
    ratio,
  );
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
