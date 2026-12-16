"use client"

import { useRouter } from "next/navigation"
import { useState, useTransition } from "react"
import { LoaderCircle } from "lucide-react"
import { cn } from "cn"
import { Notice } from "@/components/notice"
import { Button } from "@/components/ui/button"
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips"
import { useT } from "@/lib/i18n/client"
import type { ActionResult, ConsentType } from "@/lib/types"

const TYPES: ConsentType[] = ["research", "rct_sharing", "software"]
type Choices = Record<ConsentType, boolean>

/**
 * Trois consentements séparés, chacun avec « J'accepte » / « Je refuse ».
 * Aucune réponse n'est cochée d'avance : un consentement se donne, il ne se présume pas.
 */
export function ConsentForm({
  initial,
  submitLabel,
  onSubmit,
  compact,
}: {
  initial?: Partial<Record<ConsentType, boolean>>
  submitLabel: string
  onSubmit: (choices: Choices) => Promise<ActionResult>
  compact?: boolean
}) {
  const t = useT()
  const router = useRouter()
  const [values, setValues] = useState<Partial<Choices>>(initial ?? {})
  const [result, setResult] = useState<ActionResult | null>(null)
  const [pending, start] = useTransition()
  const complete = TYPES.every((k) => typeof values[k] === "boolean")

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!complete) {
      setResult({ ok: false, message: t.patient.charter.chooseEach })
      return
    }
    start(async () => {
      const r = await onSubmit(values as Choices)
      setResult(r)
      if (r.ok) router.refresh()
    })
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      {TYPES.map((type) => {
        const c = t.consents[type]
        const id = `consent-${type}`
        return (
          <fieldset
            key={type}
            className={cn("rounded-card border border-border bg-card", compact ? "px-4 py-3" : "px-5 py-4")}
            aria-describedby={`${id}-help`}
          >
            <legend className="sr-only">{c.title}</legend>
            <p className="text-[15px] font-semibold" aria-hidden="true">
              {c.title}
            </p>
            <p id={`${id}-q`} className="mt-1 text-[15px] text-pretty">
              {c.question}
            </p>
            {!compact ? (
              <p id={`${id}-help`} className="mt-1.5 text-sm text-muted-foreground">
                {c.help}
              </p>
            ) : (
              <span id={`${id}-help`} className="sr-only">
                {c.help}
              </span>
            )}
            <ChoiceChips
              aria-labelledby={`${id}-q`}
              value={values[type] === undefined ? "" : values[type] ? "yes" : "no"}
              onValueChange={(v) => {
                setValues((prev) => ({ ...prev, [type]: v === "yes" }))
                setResult(null)
              }}
              className="mt-3"
            >
              <ChoiceChip value="yes">{t.consents.accept}</ChoiceChip>
              <ChoiceChip value="no">{t.consents.refuse}</ChoiceChip>
            </ChoiceChips>
            {type === "software" && values.software === false ? (
              <p className="mt-2 text-sm text-warning">{t.patient.charter.softwareRequired}</p>
            ) : null}
          </fieldset>
        )
      })}

      <div aria-live="polite" className="empty:hidden">
        {result ? (
          <Notice tone={result.ok ? "success" : "error"} role={result.ok ? "status" : "alert"}>
            {result.ok ? result.message : result.message}
          </Notice>
        ) : null}
      </div>

      <div>
        <Button type="submit" size={compact ? "default" : "lg"} disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
          {pending ? t.common.saving : submitLabel}
        </Button>
      </div>
    </form>
  )
}
