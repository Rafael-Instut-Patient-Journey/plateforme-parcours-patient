"use server"

import { asUser } from "@/lib/server/db"
import { runAction, UUID } from "@/lib/server/action"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"

/** Envoie un nouveau lien de création de compte ; le précédent cesse de fonctionner. */
export async function sendInvitation(patientId: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ["secretary", "admin"],
    async (profile) => {
      if (!UUID.test(patientId)) throw Object.assign(new Error(t.errors.generic), { code: "22023" })
      // Le jeton rendu par la base n'est pas transmis au navigateur.
      await asUser(profile.id, (tx) => tx.query(`select engagement.send_invitation($1)`, [patientId]))
    },
    { revalidate: ["/admin/comptes", "/coordination/comptes"], success: t.admin.accounts.sent },
  )
}
