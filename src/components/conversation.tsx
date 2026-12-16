"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useId, useRef, useState, useTransition } from "react"
import { ArrowLeft, LoaderCircle, Send } from "lucide-react"
import { cn } from "cn"
import { sendMessage } from "@/app/actions/messages"
import { Notice } from "@/components/notice"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { dayKey, fmtDay, fmtTime } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n/client"
import type { Conversation as ConversationData } from "@/lib/types"

const REFRESH_MS = 20_000

/**
 * Une conversation entre un patient et un soignant. La touche Entrée va à la
 * ligne ; seul le bouton « Envoyer » envoie (demande de l'Institut, 23/11).
 */
export function Conversation({ data, back, patient }: { data: ConversationData; back: string; patient: boolean }) {
  const t = useT()
  const lang = useLang()
  const id = useId()
  const router = useRouter()
  const endRef = useRef<HTMLDivElement>(null)
  const [body, setBody] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const last = data.messages.at(-1)?.id

  // Les nouveaux messages arrivent sans recharger la page, si elle est visible.
  useEffect(() => {
    const timer = window.setInterval(() => document.visibilityState === "visible" && router.refresh(), REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [router])

  // Des messages viennent d'être lus : la pastille du menu se met à jour.
  useEffect(() => {
    if (data.newly_read > 0) router.refresh()
  }, [data.newly_read, router])

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" })
  }, [last])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setError(null)
    start(async () => {
      try {
        const r = await sendMessage(data.contact_id, body)
        if (!r.ok) return setError(r.message)
        setBody("")
        router.refresh()
      } catch {
        setError(t.errors.unavailable)
      }
    })
  }

  const lastMine = data.messages.findLast((m) => m.mine)

  return (
    <div className="max-w-3xl">
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-3">
        <Link href={back}>
          <ArrowLeft aria-hidden="true" />
          {t.messages.back}
        </Link>
      </Button>
      <header className="mb-5 border-b border-border pb-4">
        <h1 className="text-[22px] leading-tight font-semibold tracking-tight">{data.name}</h1>
        {data.role ? (
          <p className="mt-0.5 text-[15px] text-muted-foreground first-letter:uppercase" lang="fr">
            {data.role}
          </p>
        ) : null}
      </header>

      {data.messages.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">{t.messages.noMessage}</p>
      ) : (
        <ol role="log" aria-label={t.messages.title} className="flex flex-col gap-2">
          {data.messages.map((m, i) => {
            const newDay = i === 0 || dayKey(data.messages[i - 1]!.sent_at) !== dayKey(m.sent_at)
            return (
              <li key={m.id} className="flex flex-col">
                {newDay ? (
                  <p className="my-3 text-center text-xs font-medium text-muted-foreground">
                    <span className="inline-block first-letter:uppercase">{fmtDay(lang, m.sent_at)}</span>
                  </p>
                ) : null}
                <div
                  className={cn(
                    "max-w-[85%] rounded-card border px-3.5 py-2.5 text-[15px] leading-relaxed sm:max-w-[75%]",
                    m.mine ? "self-end border-selected-border/30 bg-selected" : "self-start border-border bg-card",
                  )}
                >
                  <span className="sr-only">{m.mine ? t.messages.you : `${data.name} : `}</span>
                  <p className="break-words whitespace-pre-wrap">{m.body}</p>
                  <p className="tabular mt-1 text-right text-xs text-muted-foreground">
                    {fmtTime(lang, m.sent_at)}
                    {m.id === lastMine?.id && m.read_at ? ` · ${t.messages.seen}` : ""}
                  </p>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {data.can_write ? (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-2 border-t border-border pt-5">
          <Label htmlFor={id}>{t.messages.write}</Label>
          <Textarea id={id} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={3} />
          <div aria-live="polite" className="empty:hidden">
            {error ? <Notice tone="error">{error}</Notice> : null}
          </div>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <p className="max-w-sm text-xs leading-relaxed text-pretty text-muted-foreground">{patient ? t.messages.emergency : null}</p>
            <Button type="submit" disabled={pending || !body.trim()}>
              {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
              {pending ? t.messages.sending : t.messages.send}
            </Button>
          </div>
        </form>
      ) : (
        <Notice tone="info" className="mt-6">
          {t.messages.closed}
        </Notice>
      )}
      <div ref={endRef} className="scroll-mb-28" />
    </div>
  )
}
