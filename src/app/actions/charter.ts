"use server"

import { asUser } from "@/lib/server/db"
import { runAction, UUID } from "@/lib/server/action"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"

type Choices = { research: boolean; rct_sharing: boolean; software: boolean }

function valid(c: Choices) {
  return [c.research, c.rct_sharing, c.software].every((v) => typeof v === "boolean")
}

/** Le patient signe en ligne (D4). */
export async function signCharter(charterId: string, choices: Choices) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["patient"],
    async (profile) => {
      if (!UUID.test(charterId) || !valid(choices)) throw Object.assign(new Error(t.patient.charter.chooseEach), { code: "22023" })
      await asUser(profile.id, (tx) =>
        tx.query(`select engagement.sign_charter($1, $2, $3, $4)`, [charterId, choices.research, choices.rct_sharing, choices.software]),
      )
    },
    { revalidate: ["/portail"], success: t.patient.charter.saved },
  )
}

/** L'accueil ou la coordinatrice reporte une charte signée sur papier pendant l'HDJ (D4). */
export async function recordCharterOnSite(patientId: string, charterId: string, choices: Choices) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["secretary", "coordinator"],
    async (profile) => {
      if (!UUID.test(patientId) || !UUID.test(charterId) || !valid(choices))
        throw Object.assign(new Error(t.patient.charter.chooseEach), { code: "22023" })
      await asUser(profile.id, (tx) =>
        tx.query(`select engagement.record_charter_on_site($1, $2, $3, $4, $5)`, [
          patientId,
          charterId,
          choices.research,
          choices.rct_sharing,
          choices.software,
        ]),
      )
    },
    { revalidate: ["/coordination"], success: t.staff.detail.recorded },
  )
}
