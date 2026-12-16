"use server"

import { asUser } from "@/lib/server/db"
import { runAction, UUID } from "@/lib/server/action"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"
import type { AppRole } from "@/lib/types"

const invalid = (message: string) => Object.assign(new Error(message), { code: "22023" })
const ADMIN: AppRole[] = ["admin"]
/** La FAQ est affichée sans compte (/faq) et dans l'espace patient. */
const PAGES = ["/admin/faq", "/faq", "/portail/faq"]

export type FaqInput = { question: string; answer: string; questionEn: string; answerEn: string; category: string }

const clean = (value: string, max: number) => value.trim().slice(0, max) || null

/** Ajoute ou modifie une question. Le journal est écrit par un déclencheur en base. */
export async function saveFaq(id: string | null, input: FaqInput) {
  const t = dictionaries[await getLang()]
  return runAction(
    ADMIN,
    async (profile) => {
      if (id !== null && !UUID.test(id)) throw invalid(t.errors.generic)
      const question = clean(input.question, 300)
      const answer = clean(input.answer, 3000)
      if (!question || !answer) throw invalid(t.admin.faq.required)
      const values = [question, answer, clean(input.questionEn, 300), clean(input.answerEn, 3000), clean(input.category, 80), profile.id]
      const rows = await asUser(profile.id, (tx) =>
        id
          ? tx.query<{ id: string }>(
              `update engagement.faq_entries
               set question = $1, answer = $2, question_en = $3, answer_en = $4, category = $5, updated_by = $6, updated_at = now()
               where id = $7 returning id`,
              [...values, id],
            )
          : tx.query<{ id: string }>(
              `insert into engagement.faq_entries (question, answer, question_en, answer_en, category, updated_by, position)
               select $1, $2, $3, $4, $5, $6, coalesce(max(position), 0) + 1 from engagement.faq_entries returning id`,
              values,
            ),
      )
      if (!rows.length) throw invalid(t.errors.generic)
    },
    { revalidate: PAGES, success: t.admin.faq.saved },
  )
}

/** Publie ou retire une question, sans la supprimer. */
export async function publishFaq(id: string, published: boolean) {
  const t = dictionaries[await getLang()]
  return runAction(
    ADMIN,
    async (profile) => {
      if (!UUID.test(id)) throw invalid(t.errors.generic)
      await asUser(profile.id, (tx) =>
        tx.query(`update engagement.faq_entries set is_published = $2, updated_by = $3, updated_at = now() where id = $1`, [
          id,
          published === true,
          profile.id,
        ]),
      )
    },
    { revalidate: PAGES, success: t.admin.faq.saved },
  )
}

/** Échange la place de deux questions voisines, en une seule transaction. */
export async function moveFaq(id: string, direction: "up" | "down") {
  const t = dictionaries[await getLang()]
  return runAction(
    ADMIN,
    async (profile) => {
      if (!UUID.test(id) || !["up", "down"].includes(direction)) throw invalid(t.errors.generic)
      await asUser(profile.id, async (tx) => {
        const rows = await tx.query<{ id: string; position: number }>(
          `select id, position from engagement.faq_entries order by position, question`,
        )
        const from = rows.findIndex((r) => r.id === id)
        const to = direction === "up" ? from - 1 : from + 1
        if (from < 0 || to < 0 || to >= rows.length) return
        const order = rows.map((r) => r.id)
        ;[order[from], order[to]] = [order[to]!, order[from]!]
        for (const [i, rowId] of order.entries()) {
          if (rows.find((r) => r.id === rowId)!.position !== i + 1)
            await tx.query(`update engagement.faq_entries set position = $2 where id = $1`, [rowId, i + 1])
        }
      })
    },
    { revalidate: PAGES, success: t.admin.faq.saved },
  )
}

export async function deleteFaq(id: string) {
  const t = dictionaries[await getLang()]
  return runAction(
    ADMIN,
    async (profile) => {
      if (!UUID.test(id)) throw invalid(t.errors.generic)
      await asUser(profile.id, (tx) => tx.query(`delete from engagement.faq_entries where id = $1`, [id]))
    },
    { revalidate: PAGES, success: t.admin.faq.deleted },
  )
}
