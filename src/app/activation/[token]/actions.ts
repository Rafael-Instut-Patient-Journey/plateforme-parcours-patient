"use server"

import { redirect } from "next/navigation"
import { activateAccount } from "@/lib/auth"
import { dictionaries } from "@/lib/i18n"
import { getLang } from "@/lib/i18n/server"
import { toAppError } from "@/lib/server/db"
import { startSession } from "@/lib/server/session"

export type ActivationState = { error: string | null; field: "birthDate" | "email" | "password" | null }

const FIELD: Record<string, ActivationState["field"]> = {
  bad_birth_date: "birthDate",
  bad_email: "email",
  email_taken: "email",
  bad_password: "password",
}

export async function createAccount(token: string, _prev: ActivationState, formData: FormData): Promise<ActivationState> {
  const t = dictionaries[await getLang()]
  const birthDate = String(formData.get("birthDate") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim()
  const password = String(formData.get("password") ?? "")
  const fail = (error: string, field: ActivationState["field"] = null): ActivationState => ({ error, field })

  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !email || !password) return fail(t.activation.missing)

  let result: { status: string; user_id?: string }
  try {
    result = await activateAccount(token, birthDate, email, password)
  } catch (error) {
    return fail(toAppError(error).kind === "unavailable" ? t.errors.unavailable : t.errors.generic)
  }

  if (result.status !== "created" || !result.user_id) {
    // Le lien a pu expirer ou se bloquer pendant la saisie.
    return fail(
      t.activation.errors[result.status] ?? t.activation.closedBody[result.status] ?? t.errors.generic,
      FIELD[result.status] ?? null,
    )
  }
  await startSession(result.user_id)
  redirect("/portail")
}
