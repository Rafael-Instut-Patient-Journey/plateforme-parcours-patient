import type { Metadata } from "next"
import Link from "next/link"
import { Brand } from "@/components/brand"
import { LangSwitch } from "@/components/lang-switch"
import { Button } from "@/components/ui/button"
import { checkInvitation } from "@/lib/auth"
import { getT } from "@/lib/i18n/server"
import { ActivationForm } from "./activation-form"

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT()
  // L'adresse contient le jeton : ni indexation, ni fuite vers un autre site.
  return { title: t.activation.title, robots: { index: false, follow: false }, referrer: "no-referrer" }
}

/** Page ouverte par le lien que le patient reçoit quand son HDJ est réservé. */
export default async function ActivationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const { t } = await getT()
  const invitation = await checkInvitation(token)
  const open = invitation.status === "valid"

  return (
    <div data-space="moi" className="flex min-h-dvh flex-col bg-background px-5 pt-5 pb-10 text-foreground sm:px-10">
      <div className="flex items-center justify-between">
        <Brand space="Institut Rafaël" />
        <LangSwitch />
      </div>
      <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col justify-center py-10">
        <h1 className="text-[30px] leading-tight font-semibold tracking-tight text-balance">
          {open ? t.activation.title : t.activation.closedTitle[invitation.status]}
        </h1>
        <p className="mt-2 text-[15px] text-pretty text-muted-foreground">
          {open ? t.activation.lead : t.activation.closedBody[invitation.status]}
        </p>
        {open ? (
          <ActivationForm token={token} email={invitation.email ?? ""} />
        ) : (
          <Button asChild variant={invitation.status === "used" ? "default" : "outline"} size="lg" className="mt-8 self-start">
            <Link href="/connexion">{t.auth.submit}</Link>
          </Button>
        )}
      </main>
    </div>
  )
}
