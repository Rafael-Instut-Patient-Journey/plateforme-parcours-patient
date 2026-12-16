import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Conversation } from "@/components/conversation"
import { requireProfile } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { openThread } from "@/lib/server/data"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  return { title: t.messages.title }
}

/** Ouvrir la page marque les messages reçus comme lus (fait en base). */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile(["coordinator", "practitioner"])
  const data = await openThread(profile, (await params).id)
  if (!data) notFound()
  return <Conversation data={data} back="/coordination/messages" patient={false} />
}
