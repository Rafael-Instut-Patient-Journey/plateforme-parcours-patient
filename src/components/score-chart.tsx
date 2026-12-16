"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@/components/ui/select"
import { fmtDate, fmtNumber } from "@/lib/format"
import { pick } from "@/lib/i18n"
import { useLang, useT } from "@/lib/i18n/client"
import type { SeriesPoint } from "@/lib/server/data"

type Point = { at: string; value: number; stage: SeriesPoint["stage"]; filledBy: SeriesPoint["filled_by"] }
type ScaleMeta = {
  code: string
  label: string
  label_en: string | null
  direction: SeriesPoint["direction"]
  min: number
  max: number
  alert_below: number | null
  alert_above: number | null
  unit: string | null
  questionnaire: string
  position: number
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.round(entry!.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])
  return { ref, width }
}

function niceTicks(min: number, max: number): number[] {
  const span = max - min
  const step = span <= 7 ? 1 : span <= 12 ? 2 : span <= 40 ? 10 : span <= 100 ? 25 : 50
  const first = Math.ceil(min / step) * step
  const ticks: number[] = []
  for (let v = first; v <= max + 1e-9; v += step) ticks.push(v)
  if (ticks[0] !== min) ticks.unshift(min)
  return ticks
}

/**
 * Évolution d'un score, passage après passage. Une seule série : pas de
 * légende, le titre la nomme. Survol et clavier : un réticule s'accroche au
 * passage le plus proche. Les mêmes valeurs sont lisibles dans un tableau.
 */
export function ScoreChart({ scale, points }: { scale: ScaleMeta; points: Point[] }) {
  const t = useT()
  const lang = useLang()
  const { ref, width } = useWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const height = 248
  const m = { top: 18, right: 56, bottom: 50, left: 40 }
  const w = Math.max(width - m.left - m.right, 10)
  const h = height - m.top - m.bottom

  const times = points.map((p) => new Date(p.at).getTime())
  const t0 = Math.min(...times)
  const t1 = Math.max(...times)
  const x = (i: number) => (points.length === 1 || t1 === t0 ? w / 2 : ((times[i]! - t0) / (t1 - t0)) * w)
  const y = (v: number) => h - ((v - scale.min) / (scale.max - scale.min || 1)) * h
  const ticks = niceTicks(scale.min, scale.max)
  const threshold = scale.alert_below ?? scale.alert_above
  const label = pick(lang, scale.label, scale.label_en)
  const unit = scale.unit ?? ""
  const better =
    scale.direction === "symptom" ? t.staff.detail.lowerBetter : scale.direction === "functional" || scale.code === "QL2" || scale.code === "SAT" || scale.code === "MO10" ? t.staff.detail.higherBetter : null

  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ")
  const last = points[points.length - 1]

  function nearest(clientX: number, rect: DOMRect) {
    const px = clientX - rect.left - m.left
    let best = 0
    let bestD = Infinity
    points.forEach((_, i) => {
      const d = Math.abs(x(i) - px)
      if (d < bestD) {
        bestD = d
        best = i
      }
    })
    return best
  }

  const summary = `${label} : ${points
    .map((p) => `${fmtDate(lang, p.at)} ${fmtNumber(lang, p.value, 1)}${unit}`)
    .join(", ")}`

  const tip = active != null ? points[active] : null

  return (
    <div ref={ref} className="relative w-full select-none">
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={summary}
          tabIndex={0}
          className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onPointerMove={(e) => setActive(nearest(e.clientX, e.currentTarget.getBoundingClientRect()))}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive(points.length - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") setActive((a) => Math.min((a ?? -1) + 1, points.length - 1))
            if (e.key === "ArrowLeft") setActive((a) => Math.max((a ?? points.length) - 1, 0))
          }}
        >
          <g transform={`translate(${m.left},${m.top})`}>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={0} x2={w} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={1} />
                <text x={-10} y={y(v)} dy="0.32em" textAnchor="end" className="tabular fill-muted-foreground text-[11px]">
                  {fmtNumber(lang, v)}
                </text>
              </g>
            ))}

            {threshold != null ? (
              <g>
                <line x1={0} x2={w} y1={y(threshold)} y2={y(threshold)} stroke="var(--warning)" strokeWidth={1.25} />
                <text x={w} y={y(threshold) - 6} textAnchor="end" className="fill-muted-foreground text-[11px] font-medium">
                  {t.staff.detail.threshold} {fmtNumber(lang, threshold)}
                </text>
              </g>
            ) : null}

            {active != null ? (
              <line x1={x(active)} x2={x(active)} y1={0} y2={h} stroke="var(--foreground)" strokeOpacity={0.35} strokeWidth={1} />
            ) : null}

            <path d={path} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />

            {points.map((p, i) => (
              <circle
                key={p.at + i}
                cx={x(i)}
                cy={y(p.value)}
                r={active === i ? 6 : 4.5}
                fill="var(--chart-1)"
                stroke="var(--card)"
                strokeWidth={2}
              />
            ))}

            {last ? (
              <text
                x={x(points.length - 1) + 10}
                y={y(last.value)}
                dy="0.32em"
                className="tabular fill-foreground text-[13px] font-semibold"
              >
                {fmtNumber(lang, last.value, 0)}
              </text>
            ) : null}

            {points.map((p, i) => {
              // Libellés d'axe espacés : on saute ceux qui se chevaucheraient.
              const prev = i > 0 ? x(i - 1) : -Infinity
              if (i > 0 && i < points.length - 1 && x(i) - prev < 64) return null
              return (
                <g key={`x${i}`} transform={`translate(${x(i)},${h + 18})`}>
                  <text textAnchor="middle" className="tabular fill-muted-foreground text-[11px]">
                    {fmtDate(lang, p.at)}
                  </text>
                  <text y={15} textAnchor="middle" className="fill-foreground text-[11px] font-medium">
                    {p.stage ? t.stages[p.stage] : ""}
                  </text>
                </g>
              )
            })}
          </g>
        </svg>
      ) : (
        <div style={{ height }} />
      )}

      {tip && active != null ? (
        <div
          className="pointer-events-none absolute z-10 min-w-36 rounded-lg border border-border bg-popover px-3 py-2 text-sm shadow-raised"
          style={{
            left: Math.min(Math.max(m.left + x(active) - 72, 0), Math.max(width - 160, 0)),
            top: Math.max(m.top + y(tip.value) - 78, 0),
          }}
        >
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-0.5 w-3 rounded bg-[var(--chart-1)]" />
            <span className="tabular text-[15px] font-semibold">
              {fmtNumber(lang, tip.value, 1)}
              <span className="ml-0.5 text-xs font-normal text-muted-foreground">{unit}</span>
            </span>
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">
            {fmtDate(lang, tip.at)}
            {tip.stage ? ` · ${t.stages[tip.stage]}` : ""}
          </div>
          <div className="text-xs text-muted-foreground">{t.filledBy[tip.filledBy]}</div>
        </div>
      ) : null}

      {better ? <p className="sr-only">{better}</p> : null}
    </div>
  )
}

/** Sélecteur d'échelle + graphique + tableau des valeurs, pour la fiche patient. */
export function PatientEvolution({ series, defaultScale }: { series: SeriesPoint[]; defaultScale: string | null }) {
  const t = useT()
  const lang = useLang()
  const [showTable, setShowTable] = useState(false)

  const scales = useMemo(() => {
    const map = new Map<string, ScaleMeta>()
    for (const s of series)
      if (!map.has(s.scale))
        map.set(s.scale, {
          code: s.scale,
          label: s.label,
          label_en: s.label_en,
          direction: s.direction,
          min: s.min ?? 0,
          max: s.max ?? 100,
          alert_below: s.alert_below,
          alert_above: s.alert_above,
          unit: s.unit,
          questionnaire: s.questionnaire,
          position: s.position,
        })
    return [...map.values()]
  }, [series])

  const groups = useMemo(() => {
    const order = ["qlq_c30_initial", "k10", "suivi_institut", "satisfaction"]
    const byQ = new Map<string, ScaleMeta[]>()
    for (const s of scales) byQ.set(s.questionnaire, [...(byQ.get(s.questionnaire) ?? []), s])
    return [...byQ.entries()]
      .sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
      .map(([q, list]) => [q, list.sort((a, b) => a.position - b.position)] as const)
  }, [scales])

  const initial = scales.find((s) => s.code === defaultScale) ?? scales.find((s) => s.code === "QL2") ?? scales[0]
  const [code, setCode] = useState(initial?.code ?? "")
  const scale = scales.find((s) => s.code === code) ?? initial
  if (!scale) return null
  const points = series
    .filter((s) => s.scale === scale.code)
    .map((s) => ({ at: s.submitted_at, value: s.value, stage: s.stage, filledBy: s.filled_by }))

  const groupLabel: Record<string, string> = {
    qlq_c30_initial: "QLQ-C30",
    k10: "K10",
    suivi_institut: t.staff.detail.instituteTitle,
    satisfaction: t.dashboard.satisfaction,
  }
  const better =
    scale.direction === "symptom"
      ? t.staff.detail.lowerBetter
      : scale.direction === "functional" || ["QL2", "SAT", "MO10"].includes(scale.code)
        ? t.staff.detail.higherBetter
        : null

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[15px] font-semibold">
            {pick(lang, scale.label, scale.label_en)}
            {scale.unit ? <span className="ml-1.5 font-normal text-muted-foreground">{scale.unit}</span> : null}
          </p>
          {better ? <p className="text-sm text-muted-foreground">{better}</p> : null}
        </div>
        <div className="flex flex-col gap-1.5">
          <span id="scale-select-label" className="text-xs font-medium text-muted-foreground">
            {t.staff.detail.chooseScale}
          </span>
          <Select value={scale.code} onValueChange={setCode}>
            <SelectTrigger aria-labelledby="scale-select-label" className="w-full sm:w-72">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" className="max-h-80">
              {groups.map(([q, list]) => (
                <SelectGroup key={q}>
                  <SelectLabel>{groupLabel[q] ?? q}</SelectLabel>
                  {list.map((s) => (
                    <SelectItem key={s.code} value={s.code}>
                      {pick(lang, s.label, s.label_en)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <ScoreChart key={scale.code} scale={scale} points={points} />

      <div className="mt-2 flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => setShowTable((v) => !v)} aria-expanded={showTable}>
          {showTable ? t.staff.detail.hideValues : t.staff.detail.showValues}
        </Button>
      </div>
      {showTable ? (
        <div className="mt-2 overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <caption className="sr-only">{pick(lang, scale.label, scale.label_en)}</caption>
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">{t.admin.journal.colWhen}</th>
                <th scope="col" className="px-3 py-2 font-medium">{t.staff.patients.colStage}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">{pick(lang, scale.label, scale.label_en)}</th>
                <th scope="col" className="px-3 py-2 font-medium">{t.staff.detail.tabs.questionnaires}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {points.map((p, i) => (
                <tr key={i}>
                  <td className="tabular px-3 py-2">{fmtDate(lang, p.at)}</td>
                  <td className="px-3 py-2">{p.stage ? t.stages[p.stage] : t.stages.none}</td>
                  <td className={cn("tabular px-3 py-2 text-right font-semibold")}>
                    {fmtNumber(lang, p.value, 1)}
                    {scale.unit ? <span className="ml-0.5 font-normal text-muted-foreground">{scale.unit}</span> : null}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{t.filledBy[p.filledBy]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
