"use server"

import { asUser } from "@/lib/server/db"
import { runAction, UUID } from "@/lib/server/action"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"

/** Envoie un message à « l'autre » : un soignant pour le patient, un patient pour le soignant. */
export async function sendMessage(contactId: string, body: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["patient", "coordinator", "practitioner"],
    async (profile) => {
      if (!UUID.test(contactId) || typeof body !== "string") throw Object.assign(new Error(t.errors.generic), { code: "22023" })
      await asUser(profile.id, (tx) => tx.query(`select engagement.send_message($1, $2)`, [contactId, body]))
    },
    { revalidate: ["/portail/messages", "/coordination/messages"] },
  )
}
