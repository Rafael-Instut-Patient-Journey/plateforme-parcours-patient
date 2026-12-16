"use client"

import { useRouter } from "next/navigation"
import { useEffect, useId, useState, useTransition } from "react"
import { Check, CircleAlert, LoaderCircle, PhoneOff, Send, UserCheck } from "lucide-react"
import { cn } from "cn"
import { acknowledgeAlert, assignStage, resolveFollowup, runDetection, sendReminder } from "@/app/actions/staff"
import { Button } from "@/components/ui/button"
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useT } from "@/lib/i18n/client"
import type { ActionResult, AppRole } from "@/lib/types"

/** Retour d'action situé, annoncé aux lecteurs d'écran, effacé après quelques secondes si réussi. */
function Feedback({ result, className }: { result: ActionResult | null; className?: string }) {
  if (!result) return null
  return (
    <span
      role={result.ok ? "status" : "alert"}
      className={cn(
        "inline-flex items-center gap-1.5 text-sm font-medium",
        result.ok ? "text-success" : "text-destructive",
        className,
      )}
    >
      {result.ok ? <Check className="size-4" aria-hidden="true" /> : <CircleAlert className="size-4" aria-hidden="true" />}
      {result.message}
    </span>
  )
}

function useAction() {
  const t = useT()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  useEffect(() => {
    if (result?.ok) {
      const id = window.setTimeout(() => setResult(null), 5000)
      return () => window.clearTimeout(id)
    }
  }, [result])
  function run(fn: () => Promise<ActionResult>, after?: (r: ActionResult) => void) {
    setResult(null)
    start(async () => {
      try {
        const r = await fn()
        setResult(r)
        if (r.ok) router.refresh()
        after?.(r)
      } catch {
        setResult({ ok: false, message: t.errors.offline })
      }
    })
  }
  return { pending, result, run, setResult }
}

// ---------------------------------------------------------------------------
// Alertes
// ---------------------------------------------------------------------------

export function AckAlertButton({ alertId, label }: { alertId: string; label: string }) {
  const t = useT()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState("")
  const { pending, result, run } = useAction()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <Check aria-hidden="true" />
            {t.staff.detail.ack}
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t.staff.detail.ack}</DialogTitle>
            <DialogDescription>{label}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-note`}>{t.staff.detail.ackNote}</Label>
            <Textarea
              id={`${id}-note`}
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 500))}
              placeholder={t.staff.detail.ackNotePlaceholder}
              rows={3}
            />
          </div>
          <Feedback result={result && !result.ok ? result : null} />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button
              disabled={pending}
              onClick={() =>
                run(
                  () => acknowledgeAlert(alertId, note),
                  (r) => r.ok && setOpen(false),
                )
              }
            >
              {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
              {t.common.confirm}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Feedback result={result?.ok ? result : null} />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Présence (D7)
// ---------------------------------------------------------------------------

const OTHER_OUTCOMES = ["hospitalised", "holiday", "completed", "deceased", "lost", "reactivate"] as const

export function FollowupActions({
  patientId,
  patientName,
  role,
  status,
  compact,
}: {
  patientId: string
  patientName: string
  role: AppRole
  status: string | null
  compact?: boolean
}) {
  const t = useT()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [outcome, setOutcome] = useState<string>("hospitalised")
  const [note, setNote] = useState("")
  const [until, setUntil] = useState("")
  const [localError, setLocalError] = useState<string | null>(null)
  const { pending, result, run } = useAction()

  const allowed = OTHER_OUTCOMES.filter((o) => {
    if (role === "practitioner") return false
    if (o === "lost" && role !== "coordinator") return false
    if (o === "reactivate") return status === "lost" || status === "closed" || status === "paused"
    return true
  })
  const needsUntil = outcome === "hospitalised" || outcome === "holiday"

  function submitOther() {
    setLocalError(null)
    if (needsUntil && !until) {
      setLocalError(t.staff.calls.until)
      return
    }
    run(
      () => resolveFollowup(patientId, outcome, note, needsUntil ? until : ""),
      (r) => {
        if (r.ok) {
          setOpen(false)
          setNote("")
          setUntil("")
        }
      },
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size={compact ? "sm" : "default"}
          disabled={pending}
          onClick={() => run(() => resolveFollowup(patientId, "still_active", "", ""))}
        >
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <UserCheck aria-hidden="true" />}
          {t.staff.calls.stillActive}
        </Button>
        <Button
          variant="outline"
          size={compact ? "sm" : "default"}
          disabled={pending}
          onClick={() => run(() => resolveFollowup(patientId, "no_answer", "", ""))}
        >
          <PhoneOff aria-hidden="true" />
          {t.staff.calls.noAnswer}
        </Button>
        {allowed.length ? (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button variant="ghost" size={compact ? "sm" : "default"}>
                {t.staff.calls.other}
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle>{t.staff.calls.decisionTitle(patientName)}</DialogTitle>
                {role !== "coordinator" ? <DialogDescription>{t.staff.calls.lostCoordinatorOnly}</DialogDescription> : null}
              </DialogHeader>
              <div className="flex flex-col gap-2">
                <Label id={`${id}-outcome`}>{t.staff.calls.decision}</Label>
                <ChoiceChips
                  aria-labelledby={`${id}-outcome`}
                  value={outcome}
                  onValueChange={setOutcome}
                  className="flex-col"
                >
                  {allowed.map((o) => (
                    <ChoiceChip key={o} value={o} className="justify-start">
                      {t.outcomes[o]}
                    </ChoiceChip>
                  ))}
                </ChoiceChips>
              </div>
              {needsUntil ? (
                <div className="flex flex-col gap-2">
                  <Label htmlFor={`${id}-until`}>{t.staff.calls.until}</Label>
                  <Input
                    id={`${id}-until`}
                    type="date"
                    value={until}
                    onChange={(e) => setUntil(e.target.value)}
                    min={new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}
                    required
                    aria-invalid={localError ? true : undefined}
                  />
                </div>
              ) : null}
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-note`}>{t.staff.calls.note}</Label>
                <Textarea
                  id={`${id}-note`}
                  rows={2}
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 500))}
                  placeholder={t.staff.calls.notePlaceholder}
                />
              </div>
              {localError ? (
                <p role="alert" className="text-sm text-destructive">
                  {localError}
                </p>
              ) : null}
              <Feedback result={result && !result.ok ? result : null} />
              <DialogFooter>
                <Button variant="ghost" onClick={() => setOpen(false)}>
                  {t.common.cancel}
                </Button>
                <Button disabled={pending} onClick={submitOther}>
                  {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
                  {t.common.confirm}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
      <div aria-live="polite" className="min-h-0 empty:hidden">
        <Feedback result={result} />
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Détection, envois, rappels
// ---------------------------------------------------------------------------

export function DetectButton() {
  const t = useT()
  const { pending, result, run } = useAction()
  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button variant="outline" disabled={pending} onClick={() => run(() => runDetection())}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
        {pending ? t.staff.calls.detecting : t.staff.calls.detect}
      </Button>
      <div aria-live="polite" className="empty:hidden">
        <Feedback result={result} />
      </div>
    </div>
  )
}

export function ReminderButton({ assignmentId, disabled }: { assignmentId: string; disabled?: boolean }) {
  const t = useT()
  const { pending, result, run } = useAction()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" disabled={pending || disabled} onClick={() => run(() => sendReminder(assignmentId))}>
        {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
        {t.staff.detail.remind}
      </Button>
      <Feedback result={result} />
    </div>
  )
}

export function AssignStageForm({
  patientId,
  defaultStage,
  defaultDue,
}: {
  patientId: string
  defaultStage: "initial" | "followup" | "final"
  defaultDue: string
}) {
  const t = useT()
  const id = useId()
  const [stage, setStage] = useState<string>(defaultStage)
  const [due, setDue] = useState(defaultDue)
  const { pending, result, run } = useAction()
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        run(() => assignStage(patientId, stage, due))
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2 sm:col-span-2">
          <Label id={`${id}-stage`}>{t.staff.detail.sendStage}</Label>
          <ChoiceChips aria-labelledby={`${id}-stage`} value={stage} onValueChange={setStage}>
            {(["initial", "followup", "final"] as const).map((st) => (
              <ChoiceChip key={st} value={st}>
                {t.stages[st]}
              </ChoiceChip>
            ))}
          </ChoiceChips>
          <p className="text-xs text-muted-foreground">{t.stageHints[stage as "initial"]}</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-due`}>{t.staff.detail.sendDue}</Label>
          <Input id={`${id}-due`} type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : <Send aria-hidden="true" />}
          {t.staff.detail.sendSubmit}
        </Button>
        <div aria-live="polite">
          <Feedback result={result} />
        </div>
      </div>
    </form>
  )
}
