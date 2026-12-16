"use server"

import { asUser } from "@/lib/server/db"
import { runAction, UUID } from "@/lib/server/action"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"

// Le délai de 24 h, l'appartenance du rendez-vous et la liberté du créneau sont
// vérifiés par la base à chaque appel : un bouton caché n'est pas un contrôle.

const invalid = (message: string) => Object.assign(new Error(message), { code: "22023" })

/** Créneaux libres pour déplacer un rendez-vous (horaires ISO, dans l'ordre). */
export async function getSlots(appointmentId: string) {
  const t = dictionaries[await getLang()]
  return runAction(["patient"], async (profile) => {
    if (!UUID.test(appointmentId)) throw invalid(t.errors.generic)
    const rows = await asUser(profile.id, (tx) =>
      tx.query<{ slot: string }>(`select slot from engagement.my_appointment_slots($1) as slot`, [appointmentId]),
    )
    return rows.map((r) => r.slot)
  })
}

export async function moveAppointment(appointmentId: string, startsAt: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["patient"],
    async (profile) => {
      if (!UUID.test(appointmentId) || Number.isNaN(Date.parse(startsAt))) throw invalid(t.errors.generic)
      await asUser(profile.id, (tx) =>
        tx.query(`select engagement.move_my_appointment($1, $2::timestamptz)`, [appointmentId, startsAt]),
      )
    },
    { revalidate: ["/portail", "/coordination"], success: t.patient.appointments.moved },
  )
}

export async function cancelAppointment(appointmentId: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["patient"],
    async (profile) => {
      if (!UUID.test(appointmentId)) throw invalid(t.errors.generic)
      await asUser(profile.id, (tx) => tx.query(`select engagement.cancel_my_appointment($1)`, [appointmentId]))
    },
    { revalidate: ["/portail", "/coordination"], success: t.patient.appointments.cancelled },
  )
}
