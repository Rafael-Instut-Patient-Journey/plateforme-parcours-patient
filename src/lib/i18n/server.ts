import { cookies } from "next/headers"
import { cache } from "react"
import { dictionaries, isLang, LANG_COOKIE, type Lang } from "./index"

/** Langue choisie (cookie), le français par défaut. */
export const getLang = cache(async (): Promise<Lang> => {
  const value = (await cookies()).get(LANG_COOKIE)?.value
  return isLang(value) ? value : "fr"
})

export async function getT() {
  const lang = await getLang()
  return { lang, t: dictionaries[lang] }
}
