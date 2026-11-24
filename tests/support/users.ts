import type { CurrentUser } from "@/modules/auth/types";

/** Users of the deterministic demo dataset (prisma/seed/data.ts). */
export const secretary: CurrentUser = {
  id: "usr_sec_benali",
  name: "Nadia Benali",
  email: "secretariat@demo.test",
  role: "SECRETARIAT",
  patientId: null,
};

export const doctorMorel: CurrentUser = {
  id: "usr_doc_morel",
  name: "Dr Claire Morel",
  email: "medecin@demo.test",
  role: "SOIGNANT",
  patientId: null,
};

export const doctorBesson: CurrentUser = {
  id: "usr_doc_besson",
  name: "Dr Julien Besson",
  email: "julien.besson@demo.test",
  role: "SOIGNANT",
  patientId: null,
};

export const patientCamille: CurrentUser = {
  id: "usr_pat_durand",
  name: "Camille Durand",
  email: "patient@demo.test",
  role: "PATIENT",
  patientId: "pat_001",
};

export const coordinatorGarnier: CurrentUser = {
  id: "usr_coo_garnier",
  name: "Élise Garnier",
  email: "coordination@demo.test",
  role: "COORDINATION",
  patientId: null,
};

export const psychologistPetit: CurrentUser = {
  id: "usr_soi_petit",
  name: "Marion Petit",
  email: "marion.petit@demo.test",
  role: "SOIGNANT",
  patientId: null,
};
