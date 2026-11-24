import type { Role } from "./roles";

/**
 * Demo accounts (PLAN.md §9). Local demonstration only: the shared password is
 * displayed on the login page on purpose and protects fictitious data only.
 */
export const DEMO_PASSWORD = "demo1234";

export const DEMO_ACCOUNTS: Record<Role, { email: string; label: string }> = {
  PATIENT: { email: "patient@demo.test", label: "Patient" },
  SOIGNANT: { email: "medecin@demo.test", label: "Soignant" },
  COORDINATION: { email: "coordination@demo.test", label: "Coordination" },
  SECRETARIAT: { email: "secretariat@demo.test", label: "Secrétariat / Admin" },
};
