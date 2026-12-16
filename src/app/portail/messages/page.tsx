import type { Metadata } from "next"
import { ThreadList } from "@/components/thread-list"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { getThreads } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.messages.title }
}

export default async function MessagesPage() {
  const profile = await requireProfile(["patient"])
  const { t, lang } = await getT()
  return <ThreadList threads={await getThreads(profile)} base="/portail/messages" patient t={t} lang={lang} />
}
