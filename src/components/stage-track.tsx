import { Check } from "lucide-react"
import { cn } from "cn"
import type { Dict } from "@/lib/i18n"
import type { Stage } from "@/lib/types"

const STAGES: Stage[] = ["initial", "followup", "final"]

/**
 * Les trois temps de mesure d'Engagement, sur un fil : fait, en cours, à venir.
 * Le sens est écrit (pas seulement porté par la couleur) et lu dans l'ordre.
 */
export function StageTrack({
  done,
  current,
  t,
  dates,
  className,
}: {
  done: Stage[]
  current: Stage | null
  t: Dict
  dates?: Partial<Record<Stage, string>>
  className?: string
}) {
  return (
    <ol className={cn("relative grid grid-cols-3", className)}>
      <span aria-hidden="true" className="absolute top-[11px] right-[16.66%] left-[16.66%] h-[2px] rounded bg-border" />
      {STAGES.map((stage) => {
        const isDone = done.includes(stage) && stage !== current
        const isCurrent = stage === current
        const state = isDone ? t.patient.home.stateDone : isCurrent ? t.patient.home.stateCurrent : t.patient.home.stateUpcoming
        return (
          <li key={stage} className="relative flex flex-col items-center gap-2 text-center">
            <span
              aria-hidden="true"
              className={cn(
                "relative z-10 flex size-6 items-center justify-center rounded-full border-2 bg-card",
                isDone && "border-primary bg-primary text-primary-foreground",
                isCurrent && "border-primary",
                !isDone && !isCurrent && "border-border-strong",
              )}
            >
              {isDone ? <Check className="size-3.5" strokeWidth={3} /> : null}
              {isCurrent ? <span className="size-2.5 rounded-full bg-primary" /> : null}
            </span>
            <span className="text-[13px] leading-tight font-semibold">{t.stages[stage]}</span>
            <span className={cn("text-xs", isCurrent ? "font-medium text-primary" : "text-muted-foreground")}>
              {dates?.[stage] ?? state}
              <span className="sr-only">{dates?.[stage] ? `, ${state}` : null}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
