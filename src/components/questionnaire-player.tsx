"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react"
import { ArrowLeft, Check, CloudOff, LoaderCircle, Pencil, Save, UserRound } from "lucide-react"
import { cn } from "cn"
import { Notice } from "@/components/notice"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { clearDraft, readDraft, writeDraft } from "@/lib/draft"
import { pick } from "@/lib/i18n"
import { useLang, useT } from "@/lib/i18n/client"
import type { PlayerData } from "@/lib/server/data"
import type { ActionResult, ChoiceOption, Question } from "@/lib/types"

type Submit = (assignmentId: string, answers: { question_id: string; value_int: number }[], comment: string) => Promise<ActionResult>

function optionsFor(q: Question): ChoiceOption[] {
  if (q.options?.length) return q.options
  const min = q.value_min ?? 0
  const max = q.value_max ?? 0
  return Array.from({ length: Math.max(0, max - min + 1) }, (_, i) => ({ value: min + i, fr: String(min + i), en: String(min + i) }))
}

export function QuestionnairePlayer({
  data,
  submit,
  doneHref,
  exitHref,
}: {
  data: PlayerData
  submit: Submit
  doneHref: string
  exitHref: string
}) {
  const t = useT()
  const lang = useLang()
  const router = useRouter()
  const { questions, questionnaire, assignment, patientName } = data
  const total = questions.length
  const REVIEW = total

  const [step, setStep] = useState(-1)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [comment, setComment] = useState("")
  const [savedAt, setSavedAt] = useState<string | null>(null)
  const [returnToReview, setReturnToReview] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [numberDraft, setNumberDraft] = useState("")
  const [numberError, setNumberError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [loaded, setLoaded] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const advanceTimer = useRef<number | null>(null)

  // Reprise d'un brouillon gardé sur l'appareil.
  useEffect(() => {
    const draft = readDraft(assignment.id)
    if (draft) {
      setAnswers(draft.answers)
      setComment(draft.comment ?? "")
      setStep(Math.min(Math.max(draft.step, 0), REVIEW))
      setSavedAt(draft.savedAt)
    }
    setLoaded(true)
  }, [assignment.id, REVIEW])

  // Sauvegarde à chaque changement : rien n'est perdu si l'onglet se ferme.
  useEffect(() => {
    if (!loaded || step < 0) return
    const savedAtNow = new Date().toISOString()
    if (writeDraft(assignment.id, { answers, comment, step, savedAt: savedAtNow })) setSavedAt(savedAtNow)
  }, [answers, comment, step, loaded, assignment.id])

  useEffect(() => {
    if (step >= 0) headingRef.current?.focus({ preventScroll: false })
    return () => {
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current)
    }
  }, [step])

  const question = step >= 0 && step < total ? questions[step] : null

  useEffect(() => {
    if (question?.type === "numeric") {
      const v = answers[question.id]
      setNumberDraft(v == null ? "" : String(v))
      setNumberError(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id])

  const answeredCount = useMemo(() => questions.filter((q) => answers[q.id] != null).length, [questions, answers])
  const missing = useMemo(() => questions.filter((q) => q.is_required && answers[q.id] == null), [questions, answers])

  const goNext = useCallback(() => {
    setError(null)
    if (returnToReview) {
      setReturnToReview(false)
      setStep(REVIEW)
    } else {
      setStep((s) => Math.min(s + 1, REVIEW))
    }
  }, [returnToReview, REVIEW])

  function choose(q: Question, value: number, advance: boolean) {
    setAnswers((prev) => ({ ...prev, [q.id]: value }))
    if (advance) {
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current)
      advanceTimer.current = window.setTimeout(goNext, 260)
    }
  }

  function commitNumber(q: Question): boolean {
    const min = q.value_min ?? 0
    const max = q.value_max ?? 9999
    const raw = numberDraft.trim().replace(",", ".")
    if (raw === "") {
      if (q.is_required) {
        setNumberError(t.patient.player.required)
        return false
      }
      setAnswers((prev) => {
        const next = { ...prev }
        delete next[q.id]
        return next
      })
      return true
    }
    const value = Number(raw)
    if (!Number.isInteger(value) || value < min || value > max) {
      setNumberError(t.patient.player.numberInvalid(min, max))
      return false
    }
    setAnswers((prev) => ({ ...prev, [q.id]: value }))
    return true
  }

  function onNext() {
    if (!question) return
    if (question.type === "numeric") {
      if (commitNumber(question)) goNext()
      return
    }
    if (question.is_required && answers[question.id] == null) {
      setError(t.patient.player.required)
      return
    }
    goNext()
  }

  function onSubmit() {
    setError(null)
    if (missing.length) {
      setError(t.patient.player.incomplete(missing.length))
      return
    }
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setError(t.errors.offline)
      return
    }
    const payload = questions
      .filter((q) => answers[q.id] != null)
      .map((q) => ({ question_id: q.id, value_int: answers[q.id]! }))
    startTransition(async () => {
      try {
        const result = await submit(assignment.id, payload, comment.trim())
        if (result.ok) {
          clearDraft(assignment.id)
          router.push(doneHref)
          router.refresh()
        } else {
          setError(result.message)
        }
      } catch {
        setError(t.errors.offline)
      }
    })
  }

  const title = pick(lang, questionnaire.title, questionnaire.title_en)
  const description = pick(lang, questionnaire.description, questionnaire.description_en)
  const percent = Math.round((answeredCount / Math.max(total, 1)) * 100)

  const savedLabel = savedAt ? (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
      <Save className="size-3.5" aria-hidden="true" />
      {t.patient.player.savedLocally}
    </span>
  ) : null

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-6 flex items-center justify-between gap-3">
        <Button asChild variant="ghost" size="sm" className="-ml-3">
          <Link href={exitHref}>
            <ArrowLeft aria-hidden="true" />
            {step >= 0 ? t.patient.player.saveExit : t.common.back}
          </Link>
        </Button>
        {step >= 0 ? savedLabel : null}
      </div>

      {patientName ? (
        <Notice tone="info" title={t.patient.player.onBehalf(patientName)} className="mb-6">
          {t.patient.player.onBehalfHelp}
        </Notice>
      ) : null}

      <header className="mb-6">
        <h1 className="text-[24px] leading-tight font-semibold tracking-tight text-balance sm:text-[28px]">{title}</h1>
        {questionnaire.instrument_note ? (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <Badge variant="warning">{t.patient.player.provisional}</Badge>
            <span>{t.patient.player.provisionalHelp}</span>
          </p>
        ) : null}
      </header>

      {step >= 0 ? (
        <div className="mb-8">
          <div className="mb-2 flex items-baseline justify-between text-sm">
            <span className="font-medium">
              {step < total ? t.patient.player.questionOf(step + 1, total) : t.patient.player.reviewTitle}
            </span>
            <span className="tabular text-muted-foreground">{percent} %</span>
          </div>
          <Progress value={percent} aria-label={`${answeredCount} / ${total}`} />
        </div>
      ) : null}

      {/* Introduction */}
      {step === -1 ? (
        <section aria-labelledby="intro-title" className="rise">
          {description ? <p className="reading text-[17px] text-foreground/90">{description}</p> : null}
          <h2 id="intro-title" className="mt-6 text-[15px] font-semibold">
            {t.patient.player.intro}
          </h2>
          <ul className="mt-3 flex flex-col gap-2.5">
            {t.patient.player.introPoints.map((p) => (
              <li key={p} className="flex gap-2.5 text-[15px]">
                <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button size="lg" onClick={() => setStep(0)} disabled={!loaded}>
              {answeredCount ? t.patient.player.continue : t.patient.player.begin}
            </Button>
            <span className="text-sm text-muted-foreground">
              {[questionnaire.estimated_minutes ? t.common.aboutMinutes(questionnaire.estimated_minutes) : null, t.common.questions(total)]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
        </section>
      ) : null}

      {/* Une question */}
      {question ? (
        <section key={question.id} aria-labelledby="question-title" className="rise">
          {pick(lang, question.context, question.context_en) ? (
            <p className="mb-2 text-sm font-medium text-muted-foreground">{pick(lang, question.context, question.context_en)}</p>
          ) : null}
          <h2
            id="question-title"
            ref={headingRef}
            tabIndex={-1}
            className="text-[20px] leading-snug font-semibold tracking-tight text-pretty outline-none sm:text-[22px]"
          >
            {pick(lang, question.label, question.label_en)}
          </h2>

          <div className="mt-6">
            {question.type === "numeric" ? (
              <div className="flex max-w-xs flex-col gap-2">
                <Input
                  inputMode="numeric"
                  aria-labelledby="question-title"
                  aria-describedby="number-help"
                  aria-invalid={numberError ? true : undefined}
                  placeholder={t.patient.player.numberPlaceholder}
                  value={numberDraft}
                  onChange={(e) => {
                    setNumberDraft(e.target.value)
                    setNumberError(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      onNext()
                    }
                  }}
                  className="h-12 text-lg"
                />
                <p id="number-help" className={cn("text-sm", numberError ? "text-destructive" : "text-muted-foreground")}>
                  {numberError ?? t.patient.player.numberRange(question.value_min ?? 0, question.value_max ?? 0)}
                </p>
              </div>
            ) : (
              (() => {
                const options = optionsFor(question)
                const compact = options.every((o) => /^\d+$/.test(o.fr))
                return (
                  <ChoiceChips
                    aria-labelledby="question-title"
                    value={answers[question.id] != null ? String(answers[question.id]) : ""}
                    onValueChange={(v) => choose(question, Number(v), false)}
                    className={cn(
                      compact ? "grid grid-cols-6 gap-2 sm:grid-cols-11" : "flex flex-col gap-2",
                    )}
                  >
                    {options.map((o) => (
                      <ChoiceChip
                        key={o.value}
                        value={String(o.value)}
                        onClick={() => choose(question, o.value, true)}
                        className={cn(compact ? "min-h-12 px-0 tabular" : "min-h-12 w-full justify-start px-4 text-left")}
                      >
                        {lang === "en" ? o.en : o.fr}
                      </ChoiceChip>
                    ))}
                  </ChoiceChips>
                )
              })()
            )}
          </div>

          <div aria-live="polite" className="mt-4 empty:hidden">
            {error ? <p className="text-sm font-medium text-destructive">{error}</p> : null}
          </div>

          <div className="mt-8 flex items-center justify-between gap-3 border-t border-border pt-5">
            <Button variant="ghost" onClick={() => setStep((s) => Math.max(s - 1, -1))}>
              <ArrowLeft aria-hidden="true" />
              {t.patient.player.previous}
            </Button>
            <Button variant={answers[question.id] != null || question.type === "numeric" ? "default" : "outline"} onClick={onNext}>
              {returnToReview ? t.patient.player.review : step === total - 1 ? t.patient.player.review : t.patient.player.next}
            </Button>
          </div>
        </section>
      ) : null}

      {/* Relecture et envoi */}
      {step === REVIEW ? (
        <section aria-labelledby="review-title" className="rise">
          <h2 id="review-title" ref={headingRef} tabIndex={-1} className="text-[20px] font-semibold tracking-tight outline-none">
            {t.patient.player.reviewTitle}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{t.patient.player.reviewLead}</p>

          <ol className="mt-5 divide-y divide-border rounded-card border border-border bg-card">
            {questions.map((q, i) => {
              const v = answers[q.id]
              const option = v == null ? null : optionsFor(q).find((o) => o.value === v)
              const shown = v == null ? null : q.type === "numeric" ? String(v) : option ? (lang === "en" ? option.en : option.fr) : String(v)
              return (
                <li key={q.id} className="flex items-start gap-3 px-4 py-3">
                  <span className="tabular w-6 shrink-0 pt-0.5 text-sm text-muted-foreground">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-pretty text-foreground/80">{pick(lang, q.label, q.label_en)}</p>
                    <p className={cn("mt-0.5 text-[15px] font-semibold", v == null && "font-medium text-warning")}>
                      {shown ?? t.patient.player.missing}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setReturnToReview(true)
                      setStep(i)
                    }}
                    aria-label={`${t.patient.player.change} : ${t.patient.player.questionOf(i + 1, total)}`}
                  >
                    <Pencil aria-hidden="true" />
                    <span className="hidden sm:inline">{t.patient.player.change}</span>
                  </Button>
                </li>
              )
            })}
          </ol>

          <div className="mt-6 flex flex-col gap-2">
            <label htmlFor="comment" className="text-sm font-semibold">
              {t.patient.player.comment}
            </label>
            <Textarea
              id="comment"
              value={comment}
              onChange={(e) => setComment(e.target.value.slice(0, 2000))}
              rows={3}
              aria-describedby="comment-help"
            />
            <p id="comment-help" className="text-xs text-muted-foreground">
              {t.patient.player.commentHelp}
            </p>
          </div>

          <div aria-live="assertive" className="mt-5 empty:hidden">
            {error ? (
              <Notice tone="error" role="alert">
                <span className="flex items-center gap-2">
                  {error === t.errors.offline ? <CloudOff className="size-4" aria-hidden="true" /> : null}
                  {error}
                </span>
              </Notice>
            ) : null}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            <Button variant="ghost" onClick={() => setStep(total - 1)}>
              <ArrowLeft aria-hidden="true" />
              {t.patient.player.previous}
            </Button>
            <Button size="lg" onClick={onSubmit} disabled={pending}>
              {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : patientName ? <UserRound aria-hidden="true" /> : null}
              {pending ? t.patient.player.sending : t.patient.player.send}
            </Button>
          </div>
        </section>
      ) : null}
    </div>
  )
}
