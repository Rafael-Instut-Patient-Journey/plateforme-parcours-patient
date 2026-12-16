/** Périodes proposées pour les indicateurs, en mois (mêmes valeurs que dashboard_summary). */
export const PERIODS = [3, 6, 12, 24] as const

export function parsePeriod(value: string | undefined): number {
  const n = Number(value)
  return (PERIODS as readonly number[]).includes(n) ? n : 12
}
