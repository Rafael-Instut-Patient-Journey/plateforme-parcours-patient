"use server"

import { asUser } from "@/lib/server/db"
import { runAction, UUID } from "@/lib/server/action"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"

const invalid = (message: string) => Object.assign(new Error(message), { code: "22023" })

/** D2 / alertes : l'équipe marque une alerte comme lue, avec une note facultative. */
export async function acknowledgeAlert(alertId: string, note: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["coordinator", "practitioner"],
    async (profile) => {
      if (!UUID.test(alertId)) throw invalid(t.errors.generic)
      await asUser(profile.id, (tx) =>
        tx.query(`select engagement.acknowledge_alert($1, $2)`, [alertId, note.trim().slice(0, 500) || null]),
      )
    },
    { revalidate: ["/coordination"], success: t.staff.calls.done },
  )
}

const OUTCOMES = ["still_active", "no_answer", "hospitalised", "holiday", "completed", "deceased", "lost", "reactivate"]

/** D7 : « toujours dans le parcours » en un clic, ou un motif. Les droits par rôle sont vérifiés en base. */
export async function resolveFollowup(patientId: string, outcome: string, note: string, until: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["coordinator", "practitioner", "secretary"],
    async (profile) => {
      if (!UUID.test(patientId) || !OUTCOMES.includes(outcome)) throw invalid(t.errors.generic)
      const untilDate = until && /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null
      await asUser(profile.id, (tx) =>
        tx.query(`select engagement.resolve_followup($1, $2, $3, $4::date)`, [
          patientId,
          outcome,
          note.trim().slice(0, 500) || null,
          untilDate,
        ]),
      )
    },
    { revalidate: ["/coordination"], success: t.staff.calls.done },
  )
}

/** D3 : relance la détection des patients à risque de perte de vue. */
export async function runDetection() {
  const t = dictionaries[await getLang()]
  return runAction(
    ["coordinator", "secretary"],
    async (profile) => {
      const [row] = await asUser(profile.id, (tx) => tx.query<{ n: number }>(`select engagement.detect_lost_to_followup() as n`))
      return row?.n ?? 0
    },
    { revalidate: ["/coordination"], success: (n) => t.staff.calls.detected(n) },
  )
}

/** D1 / D8 / D9 : envoie le lot de questionnaires d'une étape. */
export async function assignStage(patientId: string, stage: string, due: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["coordinator", "secretary"],
    async (profile) => {
      if (!UUID.test(patientId) || !["initial", "followup", "final"].includes(stage)) throw invalid(t.errors.generic)
      if (due && !/^\d{4}-\d{2}-\d{2}$/.test(due)) throw invalid(t.errors.generic)
      const [row] = await asUser(profile.id, (tx) =>
        tx.query<{ n: number }>(`select engagement.assign_stage($1, $2::engagement.pathway_stage, $3::date) as n`, [
          patientId,
          stage,
          due || null,
        ]),
      )
      return row?.n ?? 0
    },
    { revalidate: ["/coordination", "/portail"], success: (n) => t.staff.detail.sendDone(n) },
  )
}

/** N1 : rappel au patient pour un questionnaire en attente (un par 24 h au plus). */
export async function sendReminder(assignmentId: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["coordinator", "secretary"],
    async (profile) => {
      if (!UUID.test(assignmentId)) throw invalid(t.errors.generic)
      await asUser(profile.id, (tx) => tx.query(`select engagement.send_questionnaire_reminder($1)`, [assignmentId]))
    },
    { revalidate: ["/coordination"], success: t.staff.detail.reminderSent },
  )
}
