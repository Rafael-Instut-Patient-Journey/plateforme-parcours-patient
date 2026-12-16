"use client"

import { useRouter } from "next/navigation"
import { useId, useState, useTransition } from "react"
import { LoaderCircle } from "lucide-react"
import { cancelAppointment, getSlots, moveAppointment } from "@/app/actions/appointments"
import { Notice } from "@/components/notice"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { dayKey, fmtDateTime, fmtDay, fmtTime } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n/client"
import type { ActionResult, MyAppointment } from "@/lib/types"

const DAYS_SHOWN = 6

/** Rendez-vous à venir, avec « Déplacer » et « Annuler » quand la base le permet. */
export function AppointmentList({
  appointments,
  notice,
  empty,
}: {
  appointments: MyAppointment[]
  notice: number
  empty: React.ReactNode
}) {
  const t = useT()
  const lang = useLang()
  const id = useId()
  const router = useRouter()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<ActionResult | null>(null)
  const [moving, setMoving] = useState<MyAppointment | null>(null)
  const [cancelling, setCancelling] = useState<MyAppointment | null>(null)
  const [slots, setSlots] = useState<string[] | null>(null)
  const [day, setDay] = useState("")
  const [slot, setSlot] = useState("")
  const [allDays, setAllDays] = useState(false)

  const byDay = new Map<string, string[]>()
  for (const s of slots ?? []) byDay.set(dayKey(s), [...(byDay.get(dayKey(s)) ?? []), s])
  const days = [...byDay.keys()]

  function call(fn: () => Promise<ActionResult>, after: (r: ActionResult) => void) {
    setResult(null)
    start(async () => {
      try {
        after(await fn())
      } catch {
        setResult({ ok: false, message: t.errors.offline })
      }
    })
  }

  function loadSlots(appointmentId: string) {
    setSlots(null)
    setDay("")
    setSlot("")
    setAllDays(false)
    call(
      () => getSlots(appointmentId),
      (r) => (r.ok ? setSlots(r.data as string[]) : setResult(r)),
    )
  }

  function done(r: ActionResult) {
    setResult(r)
    if (!r.ok) return
    setMoving(null)
    setCancelling(null)
    router.refresh()
  }

  const error = result && !result.ok ? <Notice tone="error" role="alert">{result.message}</Notice> : null
  const inDialog = Boolean(moving || cancelling)

  return (
    <>
      <div aria-live="polite" className="mb-4 empty:hidden">
        {result?.ok && result.message ? <Notice tone="success">{result.message}</Notice> : !inDialog ? error : null}
      </div>

      {appointments.length === 0 ? (
        empty
      ) : (
        <ul className="flex flex-col gap-3">
          {appointments.map((a) => {
            const label = `${a.kind}, ${fmtDateTime(lang, a.starts_at)}`
            return (
              <li key={a.id} className="rounded-card border border-border bg-card px-4 py-4 shadow-card">
                <p className="text-[15px]">
                  <span className="inline-block font-semibold first-letter:uppercase">{fmtDay(lang, a.starts_at)}</span>
                  <span className="tabular font-semibold"> · {fmtTime(lang, a.starts_at)}</span>
                </p>
                <p className="mt-1 text-[17px] font-semibold tracking-tight">{a.kind}</p>
                {a.practitioner ? <p className="text-[15px] text-muted-foreground">{t.patient.home.with(a.practitioner)}</p> : null}
                {a.moved_from ? (
                  <p className="mt-1 text-sm text-muted-foreground">{t.patient.appointments.movedFrom(fmtDateTime(lang, a.moved_from))}</p>
                ) : null}
                {a.change === "ok" ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      aria-label={`${t.patient.appointments.move} : ${label}`}
                      onClick={() => {
                        setMoving(a)
                        loadSlots(a.id)
                      }}
                    >
                      {t.patient.appointments.move}
                    </Button>
                    <Button
                      variant="ghost"
                      aria-label={`${t.patient.appointments.cancel} : ${label}`}
                      onClick={() => {
                        setResult(null)
                        setCancelling(a)
                      }}
                    >
                      {t.patient.appointments.cancel}
                    </Button>
                  </div>
                ) : (
                  <p className="mt-3 border-t border-border pt-3 text-sm text-pretty text-muted-foreground">
                    {a.change === "contact" ? t.patient.appointments.contact : t.patient.appointments.tooLate(notice)}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <Dialog open={moving !== null} onOpenChange={(o) => !o && setMoving(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t.patient.appointments.moveTitle}</DialogTitle>
            <DialogDescription>
              {moving ? t.patient.appointments.current(moving.kind, fmtDateTime(lang, moving.starts_at)) : null}
            </DialogDescription>
          </DialogHeader>

          {moving && slots === null && !error ? (
            <p role="status" className="flex items-center gap-2 py-4 text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              {t.common.loading}
            </p>
          ) : null}
          {slots?.length === 0 ? <Notice tone="info">{t.patient.appointments.noSlots}</Notice> : null}

          {days.length ? (
            <div className="flex flex-col gap-5">
              <div>
                <p id={`${id}-day`} className="mb-2 font-semibold">
                  {t.patient.appointments.chooseDay}
                </p>
                <ChoiceChips
                  aria-labelledby={`${id}-day`}
                  value={day}
                  onValueChange={(v) => {
                    setDay(v)
                    setSlot("")
                    setResult(null)
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2"
                >
                  {(allDays ? days : days.slice(0, DAYS_SHOWN)).map((d) => (
                    <ChoiceChip key={d} value={d} className="justify-start">
                      <span className="inline-block first-letter:uppercase">{fmtDay(lang, d)}</span>
                    </ChoiceChip>
                  ))}
                </ChoiceChips>
                {!allDays && days.length > DAYS_SHOWN ? (
                  <Button type="button" variant="link" className="mt-1 px-0" onClick={() => setAllDays(true)}>
                    {t.patient.appointments.moreDays}
                  </Button>
                ) : null}
              </div>
              {day ? (
                <div>
                  <p id={`${id}-time`} className="mb-2 font-semibold">
                    {t.patient.appointments.chooseTime}
                  </p>
                  <ChoiceChips
                    aria-labelledby={`${id}-time`}
                    value={slot}
                    onValueChange={(v) => {
                      setSlot(v)
                      setResult(null)
                    }}
                  >
                    {(byDay.get(day) ?? []).map((s) => (
                      <ChoiceChip key={s} value={s} className="tabular">
                        {fmtTime(lang, s)}
                      </ChoiceChip>
                    ))}
                  </ChoiceChips>
                </div>
              ) : null}
            </div>
          ) : null}

          {error}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setMoving(null)}>
              {t.common.close}
            </Button>
            <Button
              type="button"
              disabled={pending || !slot}
              onClick={() =>
                moving &&
                call(
                  () => moveAppointment(moving.id, slot),
                  (r) => {
                    done(r)
                    // Créneau pris entre-temps : on recharge, l'erreur reste affichée.
                    if (!r.ok) {
                      setSlot("")
                      void getSlots(moving.id).then((x) => x.ok && setSlots(x.data as string[]), () => {})
                    }
                  },
                )
              }
            >
              {pending && slot ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
              {t.patient.appointments.confirmMove}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={cancelling !== null} onOpenChange={(o) => !o && setCancelling(null)}>
        <AlertDialogContent className="data-[size=default]:sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>{t.patient.appointments.cancelTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {cancelling ? `${t.patient.appointments.current(cancelling.kind, fmtDateTime(lang, cancelling.starts_at))}. ` : null}
              {t.patient.appointments.cancelBody}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error}
          <AlertDialogFooter>
            <AlertDialogCancel>{t.patient.appointments.keep}</AlertDialogCancel>
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() => cancelling && call(() => cancelAppointment(cancelling.id), done)}
            >
              {pending ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : null}
              {t.patient.appointments.confirmCancel}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
