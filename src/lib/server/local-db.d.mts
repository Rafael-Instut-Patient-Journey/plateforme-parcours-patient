import type { PGlite } from "@electric-sql/pglite"

export interface DemoAccount {
  id: string
  email: string
  password: string
  full_name: string
  role: "patient" | "secretary" | "coordinator" | "practitioner" | "admin"
  patient_id?: string
}

export const DEMO_ACCOUNTS: DemoAccount[]
export const CARE_TEAMS: { patient: string; professional: string; role: string }[]
export const PARSERS: Record<20 | 1700 | 1082 | 1114 | 1184, (value: string) => unknown>
export function sqlFiles(root: string): string[]
export function openLocalDb(options: {
  dataDir: string
  root: string
  log?: (message: string) => void
}): Promise<PGlite>
export function removeLocalDb(dataDir: string): void
