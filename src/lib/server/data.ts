
// Lectures, au nom de l'utilisateur connecté. Chaque fonction passe par
// asUser : la base applique les politiques RLS et les contrôles des fonctions
// SQL ; rien n'est filtré seulement côté TypeScript.

import { asAnon, asService, asUser, dbMode } from "./db"
import type {
  Appointment,
  AssignmentStatus,
  CareEntry,
  ChoiceOption,
  ConsentType,
  Conversation,
  Direction,
  FaqEntry,
  FilledBy,
  FollowupStatus,
  MessageThread,
  MyAppointment,
  Pathway,
  PatientAccount,
  Profile,
  Question,
  Stage,
} from "@/lib/types"

// ---------------------------------------------------------------------------
// Patient
// ---------------------------------------------------------------------------

export type PatientAssignment = {
  id: string
  status: AssignmentStatus
  stage: Stage | null
  due_at: string | null
  assigned_at: string
  completed_at: string | null
  filled_by: FilledBy | null
  code: string
  title: string
  title_en: string | null
  estimated_minutes: number | null
  question_count: number
}

const ASSIGNMENT_SQL = `
  select a.id, a.status, a.stage, a.due_at, a.assigned_at, a.completed_at,
         r.filled_by, q.code, q.title, q.title_en, q.estimated_minutes,
         (select count(*)::int from engagement.questions qu where qu.questionnaire_id = q.id) as question_count
  from engagement.assignments a
  join engagement.questionnaires q on q.id = a.questionnaire_id
  left join engagement.responses r on r.assignment_id = a.id
  where a.patient_id = $1`

export async function getPatientHome(profile: Profile) {
  const pid = profile.patient_id
  if (!pid) return null
  return asUser(profile.id, async (tx) => {
    const [row] = await tx.query<{
      info: { first_name: string; last_name: string } | null
      pathway: Pathway | null
      appointments: Appointment[]
      consents: number
    }>(
      `select shared.patient_info($1) as info,
              shared.pathway_summary($1) as pathway,
              shared.appointments_for_patient($1) as appointments,
              (select count(*)::int from engagement.consents c where c.patient_id = $1) as consents`,
      [pid],
    )
    const assignments = await tx.query<PatientAssignment>(
      `${ASSIGNMENT_SQL} and a.status in ('pending', 'in_progress')
       order by a.due_at nulls last, a.assigned_at`,
      [pid],
    )
    const stages = await tx.query<{ stage: Stage; done: boolean }>(
      `select stage, bool_or(status = 'completed') as done
       from engagement.assignments where patient_id = $1 and stage is not null group by stage`,
      [pid],
    )
    const cares = row?.pathway?.cares?.length
      ? await tx.query<Pick<CareEntry, "code" | "title" | "title_en" | "pole">>(
          `select code, title, title_en, pole from engagement.care_catalogue
           where code = any($1::text[]) and is_published order by position`,
          [row.pathway.cares],
        )
      : []
    return {
      firstName: row?.info?.first_name ?? profile.full_name.split(" ")[0],
      pathway: row?.pathway ?? null,
      appointments: row?.appointments ?? [],
      charterSigned: (row?.consents ?? 0) > 0,
      assignments,
      cares,
      doneStages: stages.filter((x) => x.done).map((x) => x.stage),
    }
  })
}

export async function getMyAppointments(profile: Profile) {
  return asUser(profile.id, async (tx) => {
    const [row] = await tx.query<{ appointments: MyAppointment[]; notice: number }>(
      `select engagement.my_appointments() as appointments,
              (select change_notice_hours from engagement.portal_settings) as notice`,
    )
    return row!
  })
}

export async function getPatientAssignments(profile: Profile) {
  const pid = profile.patient_id
  if (!pid) return { todo: [], done: [] }
  return asUser(profile.id, async (tx) => {
    const rows = await tx.query<PatientAssignment>(
      `${ASSIGNMENT_SQL} and a.status in ('pending', 'in_progress', 'completed')
       order by coalesce(a.completed_at, a.assigned_at) desc`,
      [pid],
    )
    return {
      todo: rows
        .filter((r) => r.status !== "completed")
        .sort((a, b) => (a.due_at ?? "9999").localeCompare(b.due_at ?? "9999")),
      done: rows.filter((r) => r.status === "completed"),
    }
  })
}

export type PlayerData = {
  assignment: { id: string; status: AssignmentStatus; stage: Stage | null; due_at: string | null; patient_id: string }
  questionnaire: {
    id: string
    code: string
    title: string
    title_en: string | null
    description: string | null
    description_en: string | null
    estimated_minutes: number | null
    instrument_note: string | null
  }
  questions: Question[]
  patientName: string | null
}

/** Questionnaire à remplir, pour le patient lui-même ou l'équipe qui saisit avec lui. */
export async function getPlayer(profile: Profile, assignmentId: string): Promise<PlayerData | null> {
  if (!/^[0-9a-f-]{36}$/i.test(assignmentId)) return null
  return asUser(profile.id, async (tx) => {
    const [a] = await tx.query<PlayerData["assignment"] & { questionnaire_id: string }>(
      `select id, status, stage, due_at, patient_id, questionnaire_id
       from engagement.assignments where id = $1`,
      [assignmentId],
    )
    if (!a) return null
    const [questionnaire] = await tx.query<PlayerData["questionnaire"]>(
      `select id, code, title, title_en, description, description_en, estimated_minutes, instrument_note
       from engagement.questionnaires where id = $1`,
      [a.questionnaire_id],
    )
    if (!questionnaire) return null
    const questions = await tx.query<Question & { options: ChoiceOption[] | null }>(
      `select id, position, code, label, label_en, context, context_en, type,
              value_min, value_max, is_required, options
       from engagement.questions where questionnaire_id = $1 order by position`,
      [a.questionnaire_id],
    )
    let patientName: string | null = null
    if (profile.role !== "patient") {
      const [p] = await tx.query<{ name: string }>(
        `select concat_ws(' ', shared.patient_info($1) ->> 'first_name', shared.patient_info($1) ->> 'last_name') as name`,
        [a.patient_id],
      )
      patientName = p?.name ?? null
    }
    return {
      assignment: { id: a.id, status: a.status, stage: a.stage, due_at: a.due_at, patient_id: a.patient_id },
      questionnaire,
      questions,
      patientName,
    }
  })
}

export async function getNextAssignments(profile: Profile) {
  if (!profile.patient_id) return []
  return asUser(profile.id, (tx) =>
    tx.query<PatientAssignment>(
      `${ASSIGNMENT_SQL} and a.status in ('pending', 'in_progress')
       order by a.due_at nulls last, a.assigned_at`,
      [profile.patient_id],
    ),
  )
}

export type Charter = { id: string; version: string; body: string; published_at: string }
export type ConsentRow = { consent_type: ConsentType; granted: boolean; signed_at: string; method: "online" | "on_site" }

export async function getCharter(profile: Profile) {
  return asUser(profile.id, async (tx) => {
    const [charter] = await tx.query<Charter>(
      `select id, version, body, published_at from engagement.charter_versions
       where published_at is not null order by published_at desc limit 1`,
    )
    const consents = profile.patient_id
      ? await tx.query<ConsentRow & { charter_version_id: string }>(
          `select consent_type, granted, signed_at, method, charter_version_id
           from engagement.consents where patient_id = $1
           order by signed_at desc`,
          [profile.patient_id],
        )
      : []
    // Dernière décision pour chaque consentement.
    const latest = new Map<ConsentType, ConsentRow & { charter_version_id: string }>()
    for (const c of consents) if (!latest.has(c.consent_type)) latest.set(c.consent_type, c)
    return { charter: charter ?? null, consents: Object.fromEntries(latest) as Partial<Record<ConsentType, ConsentRow>> }
  })
}

export async function getPatientCares(profile: Profile) {
  if (!profile.patient_id) return { cares: [], pathway: null }
  return asUser(profile.id, async (tx) => {
    const [row] = await tx.query<{ pathway: Pathway | null }>(`select shared.pathway_summary($1) as pathway`, [
      profile.patient_id,
    ])
    const codes = row?.pathway?.cares ?? []
    const cares = codes.length
      ? await tx.query<CareEntry>(
          `select * from engagement.care_catalogue where code = any($1::text[]) and is_published order by position`,
          [codes],
        )
      : []
    return { cares, pathway: row?.pathway ?? null }
  })
}

// ---------------------------------------------------------------------------
// Messagerie (patient ↔ un soignant de son équipe)
// ---------------------------------------------------------------------------

export async function getThreads(profile: Profile) {
  return asUser(profile.id, (tx) => tx.query<MessageThread>(`select * from engagement.message_threads()`))
}

/** Messages non lus, pour la pastille du menu. Sans objet pour l'accueil et l'administration. */
export async function getUnreadCount(profile: Profile): Promise<number> {
  if (profile.role === "secretary" || profile.role === "admin") return 0
  return asUser(profile.id, async (tx) => {
    const [row] = await tx.query<{ n: number }>(`select engagement.unread_messages() as n`)
    return row?.n ?? 0
  })
}

/** Ouvre une conversation et marque ses messages comme lus. NULL si l'accès est refusé. */
export async function openThread(profile: Profile, contactId: string): Promise<Conversation | null> {
  if (!/^[0-9a-f-]{36}$/i.test(contactId)) return null
  try {
    return await asUser(profile.id, async (tx) => {
      const [row] = await tx.query<{ c: Conversation }>(`select engagement.open_thread($1) as c`, [contactId])
      return row!.c
    })
  } catch (error) {
    if ((error as { code?: string }).code !== "42501") throw error
    // Refusé, et enregistré : l'erreur a annulé sa transaction, on écrit donc à part.
    await asUser(profile.id, (tx) =>
      tx.query(
        `insert into engagement.audit_log (actor_id, action, entity, entity_id) values ($1, 'access_denied', 'messages', $2)`,
        [profile.id, contactId],
      ),
    )
    return null
  }
}

// ---------------------------------------------------------------------------
// Comptes patients (accueil et administration)
// ---------------------------------------------------------------------------

export async function getPatientAccounts(profile: Profile) {
  return asUser(profile.id, (tx) =>
    tx.query<PatientAccount>(
      `select * from engagement.patient_accounts()
       order by array_position(array['blocked', 'expired', 'none', 'sent', 'active'], status), last_name, first_name`,
    ),
  )
}

/**
 * Mode local seulement : aucun e-mail ne part, on relit donc le lien dans la
 * boîte d'envoi de démonstration. Avec une vraie base, renvoie toujours vide :
 * un lien n'est jamais montré à l'équipe.
 */
export async function getLocalInvitationLinks(): Promise<Record<string, string>> {
  if (dbMode !== "local") return {}
  const rows = await asService((tx) =>
    tx.query<{ patient_id: string; token: string }>(
      `select i.patient_id, n.payload ->> 'token' as token
       from demo_shared.notifications n
       join engagement.account_invitations i on i.token_hash = engagement.token_hash(n.payload ->> 'token')
       where n.kind = 'account_invitation' and i.used_at is null and i.revoked_at is null and i.expires_at > now()`,
    ),
  )
  return Object.fromEntries(rows.map((r) => [r.patient_id, `/activation/${r.token}`]))
}

// ---------------------------------------------------------------------------
// FAQ (publique ou connectée)
// ---------------------------------------------------------------------------

export async function getPublishedFaq(profile: Profile | null) {
  const sql = `select id, question, answer, question_en, answer_en, category, position, is_published
               from engagement.faq_entries where is_published order by position, question`
  return profile ? asUser(profile.id, (tx) => tx.query<FaqEntry>(sql)) : asAnon((tx) => tx.query<FaqEntry>(sql))
}

// ---------------------------------------------------------------------------
// Équipe : coordination, soignants, accueil
// ---------------------------------------------------------------------------

export type MyPatientRow = {
  patient_id: string
  first_name: string
  last_name: string
  stage: string | null
  started_at: string | null
  next_review_at: string | null
  followup_status: FollowupStatus | null
  followup_reason: string | null
  pending_count: number
  overdue_count: number
  last_response_at: string | null
  charter_signed: boolean
  clinical: boolean
  open_alerts: number | null
  ql2_first: number | null
  ql2_last: number | null
  k10_last: number | null
}

export async function getMyPatients(profile: Profile) {
  return asUser(profile.id, (tx) =>
    tx.query<MyPatientRow>(`select * from engagement.my_patients() order by last_name, first_name`),
  )
}

export type CallRow = {
  patient_id: string
  first_name: string
  last_name: string
  phone: string | null
  status: FollowupStatus
  reason: string | null
  priority: number
  missed_count: number
  days_since_contact: number | null
  call_attempts: number
  last_call_at: string | null
  detected_at: string | null
  paused_until: string | null
  next_appointment: string | null
  in_my_team: boolean
}

export async function getCallList(profile: Profile) {
  return asUser(profile.id, (tx) => tx.query<CallRow>(`select * from engagement.call_list()`))
}

export type Rule = { id: string; code: string; label: string; missed_appointments: number; days_without_contact: number }

export async function getActiveRule(profile: Profile) {
  return asUser(profile.id, async (tx) => {
    const [rule] = await tx.query<Rule>(
      `select id, code, label, missed_appointments, days_without_contact
       from engagement.followup_rules where is_active order by code limit 1`,
    )
    return rule ?? null
  })
}

export type AlertRow = {
  id: string
  patient_id: string
  first_name: string
  last_name: string
  kind: "below" | "above" | "worsened"
  value: number
  previous_value: number | null
  reason: string | null
  created_at: string
  acknowledged_at: string | null
  ack_note: string | null
  acknowledged_by: string | null
  scale: string
  label: string
  label_en: string | null
  unit: string | null
}

export async function getAlerts(profile: Profile) {
  return asUser(profile.id, (tx) =>
    tx.query<AlertRow>(
      `select sa.id, sa.patient_id, sa.kind, sa.value, sa.previous_value, sa.reason, sa.created_at,
              sa.acknowledged_at, sa.ack_note, p.full_name as acknowledged_by,
              s.code as scale, s.label, s.label_en, s.unit,
              shared.patient_info(sa.patient_id) ->> 'first_name' as first_name,
              shared.patient_info(sa.patient_id) ->> 'last_name' as last_name
       from engagement.score_alerts sa
       join engagement.scales s on s.id = sa.scale_id
       left join engagement.profiles p on p.id = sa.acknowledged_by
       where sa.acknowledged_at is null or sa.acknowledged_at > now() - interval '30 days'
       order by sa.acknowledged_at desc nulls first, sa.created_at desc`,
    ),
  )
}

export type SeriesPoint = {
  response_id: string
  submitted_at: string
  stage: Stage | null
  questionnaire: string
  filled_by: FilledBy
  scale: string
  label: string
  label_en: string | null
  direction: Direction
  scoring: "eortc" | "sum" | "raw"
  unit: string | null
  min: number | null
  max: number | null
  alert_below: number | null
  alert_above: number | null
  value: number
  position: number
}

export type OverviewAlert = {
  id: string
  scale: string
  label: string
  label_en: string | null
  value: number
  previous: number | null
  kind: "below" | "above" | "worsened"
  reason: string | null
  created_at: string
  acknowledged_at: string | null
  ack_note: string | null
  acknowledged_by: string | null
  unit: string | null
}

export type OverviewAssignment = {
  id: string
  code: string
  title: string
  title_en: string | null
  stage: Stage | null
  status: AssignmentStatus
  due_at: string | null
  assigned_at: string
  completed_at: string | null
  filled_by: FilledBy | null
  reminded_at: string | null
  reminder_count: number
}

export type PatientOverview =
  | { allowed: false }
  | { allowed: true; found: false }
  | {
      allowed: true
      found: true
      access: "clinical" | "admin_ops"
      patient: { id: string; first_name: string; last_name: string; birth_year: number | null; email: string | null; phone: string | null }
      pathway: Pathway | null
      appointments: Appointment[]
      followup: {
        status: FollowupStatus
        reason: string | null
        priority: number
        missed_count: number
        days_since_contact: number | null
        paused_until: string | null
        call_attempts: number
        last_call_at: string | null
      } | null
      events: { outcome: string; note: string | null; until: string | null; at: string; actor: string | null }[]
      consents: { type: ConsentType; granted: boolean; signed_at: string; method: "online" | "on_site"; version: string }[]
      assignments: OverviewAssignment[]
      alerts: OverviewAlert[] | null
      series: SeriesPoint[] | null
    }

export async function getPatientOverview(profile: Profile, patientId: string): Promise<PatientOverview> {
  if (!/^[0-9a-f-]{36}$/i.test(patientId)) return { allowed: true, found: false }
  return asUser(profile.id, async (tx) => {
    const [row] = await tx.query<{ o: PatientOverview }>(`select engagement.patient_overview($1) as o`, [patientId])
    return row!.o
  })
}

export async function getCareTitles(profile: Profile, codes: string[]) {
  if (!codes.length) return []
  return asUser(profile.id, (tx) =>
    tx.query<Pick<CareEntry, "code" | "title" | "title_en" | "pole">>(
      `select code, title, title_en, pole from engagement.care_catalogue where code = any($1::text[]) order by position`,
      [codes],
    ),
  )
}

export async function getPublishedCharterId(profile: Profile) {
  return asUser(profile.id, async (tx) => {
    const [c] = await tx.query<{ id: string; version: string }>(
      `select id, version from engagement.charter_versions where published_at is not null order by published_at desc limit 1`,
    )
    return c ?? null
  })
}

// ---------------------------------------------------------------------------
// Indicateurs (administration et soignants)
// ---------------------------------------------------------------------------

type Suppressible = { n: number | null; suppressed: boolean }
export type Dashboard = {
  period: { months: number; from: string; to: string }
  min_group: number
  cohort: number
  patients_in_period: number
  responses_in_period: number
  qol: ({ scale: string; label: string; label_en: string | null; direction: Direction; avg: number | null } & Suppressible)[]
  change: ({
    scale: string
    label: string
    label_en: string | null
    direction: Direction
    first_avg: number | null
    last_avg: number | null
  } & Suppressible)[]
  k10: { n: number; partial: boolean; bands: { band: "low" | "moderate" | "high" | "very_high"; n: number | null; suppressed: boolean; zero: boolean }[] }
  satisfaction: {
    n: number
    score: number | null
    items: ({ code: string; label: string; label_en: string | null; avg: number | null } & Suppressible)[]
  }
  trend: ({ month: string; avg: number | null } & Suppressible)[]
  followup: ({ status: FollowupStatus } & Suppressible)[]
}

export async function getDashboard(profile: Profile, months: number) {
  return asUser(profile.id, async (tx) => {
    const [row] = await tx.query<{ d: Dashboard }>(`select engagement.dashboard_summary($1) as d`, [months])
    return row!.d
  })
}

// ---------------------------------------------------------------------------
// Administration
// ---------------------------------------------------------------------------

export async function getAllFaq(profile: Profile) {
  return asUser(profile.id, (tx) =>
    tx.query<FaqEntry & { updated_at: string }>(
      `select id, question, answer, question_en, answer_en, category, position, is_published, updated_at
       from engagement.faq_entries order by position, question`,
    ),
  )
}

export async function getCatalogue(profile: Profile) {
  return asUser(profile.id, (tx) =>
    tx.query<CareEntry & { updated_at: string }>(`select * from engagement.care_catalogue order by position`),
  )
}

export type ScaleThreshold = {
  id: string
  code: string
  label: string
  label_en: string | null
  direction: Direction
  questionnaire: string
  alert_below: number | null
  alert_above: number | null
  alert_delta: number | null
  score_min: number | null
  score_max: number | null
  unit: string | null
}

export async function getRules(profile: Profile) {
  return asUser(profile.id, async (tx) => {
    const [rule] = await tx.query<Rule>(
      `select id, code, label, missed_appointments, days_without_contact
       from engagement.followup_rules where is_active order by code limit 1`,
    )
    const scales = await tx.query<ScaleThreshold>(
      `select s.id, s.code, s.label, s.label_en, s.direction, q.title as questionnaire,
              s.alert_below, s.alert_above, s.alert_delta, s.score_min, s.score_max, s.unit
       from engagement.scales s join engagement.questionnaires q on q.id = s.questionnaire_id
       where q.is_published and q.code in ('qlq_c30_initial', 'k10')
       order by q.code desc, s.position`,
    )
    return { rule: rule ?? null, scales }
  })
}

export type JournalRow = {
  id: number
  occurred_at: string
  action: string
  entity: string
  entity_id: string | null
  actor: string | null
  actor_role: string | null
  details: Record<string, unknown> | null
}

export async function getJournal(profile: Profile, action: string | null) {
  return asUser(profile.id, async (tx) => {
    const rows = await tx.query<JournalRow>(
      `select l.id, l.occurred_at, l.action, l.entity, l.entity_id, l.details,
              p.full_name as actor, p.role::text as actor_role
       from engagement.audit_log l
       left join engagement.profiles p on p.id = l.actor_id
       where ($1::text is null or l.action = $1)
       order by l.occurred_at desc, l.id desc
       limit 200`,
      [action],
    )
    const actions = await tx.query<{ action: string; n: number }>(
      `select action, count(*)::int as n from engagement.audit_log group by action order by action`,
    )
    return { rows, actions }
  })
}
