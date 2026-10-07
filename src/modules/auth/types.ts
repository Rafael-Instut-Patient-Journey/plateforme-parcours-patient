import type { Role } from "./roles";

/** The authenticated user, as passed to every service. */
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Set only for PATIENT accounts. */
  patientId: string | null;
};
