import type { Stat } from "@/modules/dashboard/aggregate";

const one = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const monthLabel = new Intl.DateTimeFormat("fr-FR", {
  month: "short",
  year: "2-digit",
  timeZone: "Europe/Paris",
});

export const formatScore = (value: number) => one.format(value);
export const formatNps = (value: number) => (value > 0 ? `+${value}` : String(value));
export const formatRate = (value: number) => `${Math.round(value * 100)} %`;
export const formatWait = (value: number) => `${Math.round(value)} min`;

/** "mai 26" from "2026-05". */
export const formatMonthKey = (key: string) => monthLabel.format(new Date(`${key}-15T12:00:00Z`));

export function insufficient(stat: Pick<Stat, "n">, threshold: number): string {
  return `Effectif insuffisant (${stat.n} < ${threshold})`;
}
