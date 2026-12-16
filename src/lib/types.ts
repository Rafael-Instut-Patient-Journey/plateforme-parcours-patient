export type AppRole = "patient" | "secretary" | "coordinator" | "practitioner" | "admin"

export type Profile = {
  id: string
  role: AppRole
  full_name: string
  patient_id: string | null
  is_active: boolean
}

export type Stage = "initial" | "followup" | "final"
export type AssignmentStatus = "pending" | "in_progress" | "completed" | "expired"
export type FilledBy = "patient" | "secretary" | "coordinator"
export type FollowupStatus = "active" | "confirmed_active" | "to_call" | "paused" | "lost" | "closed"
export type ConsentType = "research" | "rct_sharing" | "software"
export type Direction = "functional" | "symptom" | "global"

export type ChoiceOption = { value: number; fr: string; en: string }

export type Question = {
  id: string
  position: number
  code: string
  label: string
  label_en: string | null
  context: string | null
  context_en: string | null
  type: "likert" | "numeric" | "text" | "choice"
  value_min: number | null
  value_max: number | null
  is_required: boolean
  options: ChoiceOption[] | null
}

export type FaqEntry = {
  id: string
  question: string
  answer: string
  question_en: string | null
  answer_en: string | null
  category: string | null
  position: number
  is_published: boolean
}

/** Rendez-vous renvoyé par la fonction partagée appartenant à Agenda. */
export type Appointment = {
  id: string
  starts_at: string
  kind: string
  status: "booked" | "attended" | "cancelled" | "no_show" | string
  practitioner: string | null
  /** Horaire précédent, si le rendez-vous a été déplacé. */
  moved_from?: string | null
  changed_by?: "patient" | string | null
  changed_at?: string | null
}

/**
 * Rendez-vous vu par le patient. change : « ok » se modifie en ligne,
 * « too_late » à moins de 24 h, « contact » pour l'HDJ, null si passé ou annulé.
 * Calculé en base (engagement.appointment_change_state), jamais à l'écran.
 */
export type MyAppointment = Appointment & { change: "ok" | "too_late" | "contact" | null }

export type MessageThread = {
  contact_id: string
  name: string
  role: string | null
  can_write: boolean
  last_body: string | null
  last_at: string | null
  last_is_mine: boolean | null
  unread: number
}

export type Conversation = {
  contact_id: string
  name: string
  role: string | null
  can_write: boolean
  newly_read: number
  messages: { id: string; body: string; sent_at: string; read_at: string | null; mine: boolean }[]
}

export type PatientAccount = {
  patient_id: string
  first_name: string
  last_name: string
  email: string | null
  hdj_at: string | null
  status: "active" | "sent" | "expired" | "blocked" | "none"
  sent_at: string | null
  expires_at: string | null
}

/** Résumé de parcours renvoyé par la fonction partagée appartenant à Soins. */
export type Pathway = {
  stage: string
  started_at: string | null
  next_review_at: string | null
  coordinator: string | null
  cares: string[] | null
}

export type CareEntry = {
  id: string
  code: string
  pole: "nutrition" | "activite_physique" | "emotion" | "bien_etre" | "retour_emploi"
  title: string
  title_en: string | null
  summary: string
  summary_en: string | null
  source_url: string | null
  is_validated: boolean
  is_published: boolean
  position: number
}

export const ACCUEIL_PAR_ROLE: Record<AppRole, string> = {
  patient: "/portail",
  admin: "/admin",
  secretary: "/coordination",
  coordinator: "/coordination",
  practitioner: "/coordination",
}

export type ActionResult = { ok: true; message?: string; data?: unknown } | { ok: false; message: string }
