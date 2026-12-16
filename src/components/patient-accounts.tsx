"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { ExternalLink, LoaderCircle, Send } from "lucide-react"
import { sendInvitation } from "@/app/actions/accounts"
import { Notice } from "@/components/notice"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { fmtDate } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n/client"
import type { ActionResult, PatientAccount } from "@/lib/types"

const VARIANT = { active: "success", sent: "info", expired: "warning", blocked: "destructive", none: "neutral" } as const

/**
 * Qui a créé son compte, qui a reçu son lien. Le lien part tout seul quand
 * l'HDJ est réservé ; on le renvoie ici s'il est perdu, expiré ou bloqué.
 */
export function PatientAccounts({ accounts, links }: { accounts: PatientAccount[]; links: Record<string, string> }) {
  const t = useT()
  const lang = useLang()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [target, setTarget] = useState<string | null>(null)
  const [result, setResult] = useState<ActionResult | null>(null)
  const text = t.admin.accounts

  function send(id: string) {
    setTarget(id)
    setResult(null)
    start(async () => {
      try {
        const r = await sendInvitation(id)
        setResult(r)
        if (r.ok) router.refresh()
      } catch {
        setResult({ ok: false, message: t.errors.unavailable })
      }
    })
  }

  function detail(a: PatientAccount) {
    const parts: string[] = []
    if (a.hdj_at) parts.push(text.hdjOn(fmtDate(lang, a.hdj_at)))
    if (a.status === "sent") parts.push(text.sentOn(fmtDate(lang, a.sent_at), fmtDate(lang, a.expires_at)))
    if (a.status === "expired") parts.push(text.expiredOn(fmtDate(lang, a.expires_at)))
    if (a.status === "blocked") parts.push(text.blockedHelp)
    return parts.join(" · ")
  }

  return (
    <div className="max-w-4xl">
      <PageHeader title={text.title} lead={text.lead} />
      {Object.keys(links).length ? (
        <Notice tone="info" className="mb-4">
          {text.localNote}
        </Notice>
      ) : null}
      <div aria-live="polite" className="mb-4 empty:hidden">
        {result ? <Notice tone={result.ok ? "success" : "error"}>{result.message}</Notice> : null}
      </div>
      {accounts.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">{text.empty}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
          {accounts.map((a) => {
            const name = `${a.first_name} ${a.last_name}`
            const link = links[a.patient_id]
            const label = a.status === "none" ? text.send : text.resend
            return (
              <li key={a.patient_id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{name}</span>
                    <Badge variant={VARIANT[a.status]}>{text.status[a.status]}</Badge>
                  </p>
                  <p className="mt-1 truncate text-sm text-muted-foreground">{a.email ?? text.noEmail}</p>
                  {detail(a) ? <p className="text-sm text-muted-foreground">{detail(a)}</p> : null}
                </div>
                {a.status !== "active" ? (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {link ? (
                      <Button asChild variant="ghost" size="sm">
                        <a href={link} target="_blank" rel="noreferrer" aria-label={`${text.localLink} : ${name}`}>
                          <ExternalLink aria-hidden="true" />
                          {text.localLink}
                        </a>
                      </Button>
                    ) : null}
                    <Button variant="outline" size="sm" disabled={pending} aria-label={`${label} : ${name}`} onClick={() => send(a.patient_id)}>
                      {pending && target === a.patient_id ? (
                        <LoaderCircle className="animate-spin" aria-hidden="true" />
                      ) : (
                        <Send aria-hidden="true" />
                      )}
                      {label}
                    </Button>
                  </div>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
