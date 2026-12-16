"use client"

import { useRouter } from "next/navigation"
import { useEffect, useId, useState, useTransition } from "react"
import { ArrowDown, ArrowUp, LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react"
import { deleteFaq, moveFaq, publishFaq, saveFaq, type FaqInput } from "@/app/actions/admin"
import { Notice } from "@/components/notice"
import { PageHeader } from "@/components/page-header"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useT } from "@/lib/i18n/client"
import type { ActionResult, FaqEntry } from "@/lib/types"

const EMPTY: FaqInput = { question: "", answer: "", questionEn: "", answerEn: "", category: "" }

/** Gestion de la FAQ : ajouter, modifier, ordonner, publier, supprimer. */
export function FaqAdmin({ entries }: { entries: FaqEntry[] }) {
  const t = useT()
  const id = useId()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  const [editing, setEditing] = useState<{ id: string | null; input: FaqInput } | null>(null)
  const [removing, setRemoving] = useState<FaqEntry | null>(null)

  useEffect(() => {
    if (!result?.ok) return
    const timer = window.setTimeout(() => setResult(null), 5000)
    return () => window.clearTimeout(timer)
  }, [result])

  function run(fn: () => Promise<ActionResult>, after?: () => void) {
    setResult(null)
    start(async () => {
      try {
        const r = await fn()
        setResult(r)
        if (r.ok) {
          after?.()
          router.refresh()
        }
      } catch {
        setResult({ ok: false, message: t.errors.offline })
      }
    })
  }

  const open = (e: FaqEntry | null) => {
    setResult(null)
    setEditing({
      id: e?.id ?? null,
      input: e
        ? { question: e.question, answer: e.answer, questionEn: e.question_en ?? "", answerEn: e.answer_en ?? "", category: e.category ?? "" }
        : EMPTY,
    })
  }
  const set = (key: keyof FaqInput) => (ev: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setEditing((cur) => cur && { ...cur, input: { ...cur.input, [key]: ev.target.value } })

  const error = result && !result.ok ? <Notice tone="error" role="alert">{result.message}</Notice> : null
  const inDialog = Boolean(editing || removing)

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={t.admin.faq.title}
        lead={t.admin.faq.lead}
        actions={
          <Button onClick={() => open(null)}>
            <Plus aria-hidden="true" />
            {t.admin.faq.add}
          </Button>
        }
      />

      <div aria-live="polite" className="empty:hidden mb-4">
        {result?.ok ? <Notice tone="success">{result.message}</Notice> : !inDialog ? error : null}
      </div>

      {entries.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-4 py-6 text-sm text-muted-foreground">{t.admin.faq.empty}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
          {entries.map((e, i) => (
            <li key={e.id} className="flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{e.question}</span>
                  <Badge variant={e.is_published ? "success" : "neutral"}>{e.is_published ? t.admin.faq.published : t.admin.faq.draft}</Badge>
                  {e.category ? <Badge variant="tag">{e.category}</Badge> : null}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{e.answer}</p>
                {!e.question_en || !e.answer_en ? <p className="mt-1 text-xs text-muted-foreground">{t.admin.faq.enMissing}</p> : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={pending || i === 0}
                  aria-label={`${t.admin.faq.moveUp} : ${e.question}`}
                  onClick={() => run(() => moveFaq(e.id, "up"))}
                >
                  <ArrowUp aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={pending || i === entries.length - 1}
                  aria-label={`${t.admin.faq.moveDown} : ${e.question}`}
                  onClick={() => run(() => moveFaq(e.id, "down"))}
                >
                  <ArrowDown aria-hidden="true" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  aria-label={`${e.is_published ? t.admin.faq.unpublish : t.admin.faq.publish} : ${e.question}`}
                  onClick={() => run(() => publishFaq(e.id, !e.is_published))}
                >
                  {e.is_published ? t.admin.faq.unpublish : t.admin.faq.publish}
                </Button>
                <Button variant="outline" size="sm" disabled={pending} aria-label={`${t.common.edit} : ${e.question}`} onClick={() => open(e)}>
                  <Pencil aria-hidden="true" />
                  {t.common.edit}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  disabled={pending}
                  aria-label={`${t.common.delete} : ${e.question}`}
                  onClick={() => {
                    setResult(null)
                    setRemoving(e)
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? t.common.edit : t.admin.faq.add}</DialogTitle>
            <DialogDescription>{t.admin.faq.required}</DialogDescription>
          </DialogHeader>
          {editing ? (
            <form
              className="flex flex-col gap-4"
              onSubmit={(ev) => {
                ev.preventDefault()
                run(
                  () => saveFaq(editing.id, editing.input),
                  () => setEditing(null),
                )
              }}
            >
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-q`}>{t.admin.faq.question}</Label>
                <Input id={`${id}-q`} value={editing.input.question} onChange={set("question")} maxLength={300} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-a`}>{t.admin.faq.answer}</Label>
                <Textarea id={`${id}-a`} value={editing.input.answer} onChange={set("answer")} rows={4} maxLength={3000} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-qe`}>{`${t.admin.faq.questionEn}, ${t.common.optional}`}</Label>
                <Input id={`${id}-qe`} lang="en" value={editing.input.questionEn} onChange={set("questionEn")} maxLength={300} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-ae`}>{`${t.admin.faq.answerEn}, ${t.common.optional}`}</Label>
                <Textarea id={`${id}-ae`} lang="en" value={editing.input.answerEn} onChange={set("answerEn")} rows={3} maxLength={3000} />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor={`${id}-c`}>{`${t.admin.faq.category} (${t.common.optional})`}</Label>
                <Input id={`${id}-c`} value={editing.input.category} onChange={set("category")} maxLength={80} />
              </div>
              {error}
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                  {t.common.cancel}
                </Button>
                <Button type="submit" disabled={pending}>
                  {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
                  {t.common.save}
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.admin.faq.confirmDelete}</AlertDialogTitle>
            <AlertDialogDescription>
              {removing ? `« ${removing.question} » ` : null}
              {t.admin.faq.confirmDeleteBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error}
          <AlertDialogFooter>
            <AlertDialogCancel>{t.common.cancel}</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                removing &&
                run(
                  () => deleteFaq(removing.id),
                  () => setRemoving(null),
                )
              }
            >
              {t.common.delete}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
