import type { Role } from "../api/identity_access";

/**
 * Each group works in its own space of the Cordi family: its own name and accent colour on the
 * same base. Purely visual: what a person may see and do is still decided by the API.
 */
export type SpaceKey = "moi" | "thera" | "desk" | "cordi";

export type Space = {
  key: SpaceKey;
  /** What follows "Cordi" in the space's name: CordiMoi, CordiThéra, CordiDesk, or plain Cordi. */
  suffix: string;
};

const SPACES: Record<Role, Space> = {
  patient: { key: "moi", suffix: "Moi" },
  professional: { key: "thera", suffix: "Théra" },
  secretary: { key: "desk", suffix: "Desk" },
  coordinator: { key: "cordi", suffix: "" },
  admin: { key: "cordi", suffix: "" },
};

export function spaceFor(role: Role): Space {
  return SPACES[role];
}

/** The space's full name, e.g. "CordiMoi". */
export function spaceName(role: Role): string {
  return `Cordi${SPACES[role].suffix}`;
}
