export type AppRole =
  | "patient"
  | "secretary"
  | "coordinator"
  | "practitioner"
  | "admin";

export type Profile = {
  id: string;
  role: AppRole;
  full_name: string;
  patient_id: string | null;
  is_active: boolean;
};

export type Question = {
  id: string;
  position: number;
  code: string;
  label: string;
  type: "likert" | "numeric" | "text" | "choice";
  value_min: number | null;
  value_max: number | null;
  is_required: boolean;
};

export type FaqEntry = {
  id: string;
  question: string;
  answer: string;
  category: string | null;
  position: number;
  is_published: boolean;
};

/** Rendez-vous renvoyé par la fonction partagée appartenant à Agenda. */
export type Appointment = {
  id: string;
  starts_at: string;
  kind: string;
  status: string;
  practitioner: string | null;
};

/** Fiche patient renvoyée par la fonction partagée appartenant à Agenda. */
export type PatientInfo = {
  id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  email: string | null;
  phone: string | null;
};

export const ACCUEIL_PAR_ROLE: Record<AppRole, string> = {
  patient: "/portail",
  admin: "/admin",
  secretary: "/portail",
  coordinator: "/portail",
  practitioner: "/portail",
};
