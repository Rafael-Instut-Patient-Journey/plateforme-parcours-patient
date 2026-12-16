"use client"

import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { LoaderCircle } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Segmented, SegmentedItem } from "@/components/ui/segmented"
import { fmtMonth, fmtNumber } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n/client"
import { PERIODS } from "@/lib/periods"


/**
 * Filtre de période, au-dessus de tout ce qu'il règle. Pendant le rechargement
 * les graphiques gardent leur rendu précédent, atténué : pas de saut de mise en page.
 */
export function PeriodFrame({
  months,
  actions,
  children,
}: {
  months: number
  actions?: React.ReactNode
  children: React.ReactNode
}) {
  const t = useT()
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  const [value, setValue] = useState(String(months))
  useEffect(() => setValue(String(months)), [months])

  return (
    <div>
      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span id="period-label" className="text-sm font-medium text-muted-foreground">
            {t.dashboard.period}
          </span>
          <Segmented
            aria-labelledby="period-label"
            value={value}
            onValueChange={(v) => {
              setValue(v)
              const next = new URLSearchParams(params.toString())
              next.set("mois", v)
              start(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }))
            }}
          >
            {PERIODS.map((p) => (
              <SegmentedItem key={p} value={String(p)}>
                {t.dashboard.months(p)}
              </SegmentedItem>
            ))}
          </Segmented>
          {pending ? <LoaderCircle className="size-4 animate-spin text-muted-foreground" aria-label={t.common.loading} /> : null}
        </div>
        {actions}
      </div>
      <div aria-busy={pending} className={cn("transition-opacity duration-200", pending && "opacity-50")}>
        {children}
      </div>
    </div>
  )
}

type TrendPoint = { month: string; avg: number | null; suppressed: boolean; n: number | null }

/**
 * État de santé global, moyenne mensuelle. Une seule série : pas de légende.
 * Un mois masqué (moins de 5 passages) coupe la ligne et le dit sous l'axe.
 */
export function MonthlyTrend({ points }: { points: TrendPoint[] }) {
  const t = useT()
  const lang = useLang()
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [active, setActive] = useState<number | null>(null)
  const [table, setTable] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e!.contentRect.width)))
    ro.observe(el)
    setWidth(Math.round(el.getBoundingClientRect().width))
    return () => ro.disconnect()
  }, [])

  const height = 220
  const m = { top: 16, right: 40, bottom: 40, left: 36 }
  const w = Math.max(width - m.left - m.right, 10)
  const h = height - m.top - m.bottom
  const n = points.length
  const x = (i: number) => (n <= 1 ? w / 2 : (i / (n - 1)) * w)
  const y = (v: number) => h - (v / 100) * h

  // Segments continus entre mois visibles.
  const segments: string[] = []
  let cur = ""
  points.forEach((p, i) => {
    if (p.avg == null) {
      if (cur) segments.push(cur)
      cur = ""
      return
    }
    cur += `${cur ? "L" : "M"}${x(i).toFixed(1)},${y(p.avg).toFixed(1)}`
  })
  if (cur) segments.push(cur)

  const lastIdx = [...points.keys()].reverse().find((i) => points[i]!.avg != null)
  const labelEvery = n > 12 ? 3 : n > 6 ? 2 : 1
  const tip = active != null ? points[active] : null

  return (
    <div>
      <div ref={ref} className="relative">
        {width > 0 ? (
          <svg
            width={width}
            height={height}
            role="img"
            tabIndex={0}
            aria-label={points
              .map((p) => `${fmtMonth(lang, p.month)} : ${p.avg != null ? fmtNumber(lang, p.avg, 0) : t.dashboard.suppressed}`)
              .join(", ")}
            className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              const px = e.clientX - r.left - m.left
              setActive(Math.max(0, Math.min(n - 1, Math.round((px / w) * (n - 1)))))
            }}
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive(lastIdx ?? 0)}
            onBlur={() => setActive(null)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight") setActive((a) => Math.min((a ?? -1) + 1, n - 1))
              if (e.key === "ArrowLeft") setActive((a) => Math.max((a ?? n) - 1, 0))
            }}
          >
            <g transform={`translate(${m.left},${m.top})`}>
              {[0, 25, 50, 75, 100].map((v) => (
                <g key={v}>
                  <line x1={0} x2={w} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth={1} />
                  <text x={-8} y={y(v)} dy="0.32em" textAnchor="end" className="tabular fill-muted-foreground text-[11px]">
                    {v}
                  </text>
                </g>
              ))}
              {active != null ? (
                <line x1={x(active)} x2={x(active)} y1={0} y2={h} stroke="var(--foreground)" strokeOpacity={0.3} />
              ) : null}
              {segments.map((d, i) => (
                <path key={i} d={d} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              ))}
              {points.map((p, i) =>
                p.avg != null ? (
                  <circle
                    key={p.month}
                    cx={x(i)}
                    cy={y(p.avg)}
                    r={active === i ? 5.5 : 4}
                    fill="var(--chart-1)"
                    stroke="var(--card)"
                    strokeWidth={2}
                  />
                ) : (
                  <text key={p.month} x={x(i)} y={h - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">
                    {"<5"}
                  </text>
                ),
              )}
              {lastIdx != null ? (
                <text
                  x={x(lastIdx) + 9}
                  y={y(points[lastIdx]!.avg!)}
                  dy="0.32em"
                  className="tabular fill-foreground text-[13px] font-semibold"
                >
                  {fmtNumber(lang, points[lastIdx]!.avg, 0)}
                </text>
              ) : null}
              {points.map((p, i) =>
                i % labelEvery === 0 || i === n - 1 ? (
                  <text key={`x${p.month}`} x={x(i)} y={h + 20} textAnchor="middle" className="tabular fill-muted-foreground text-[11px]">
                    {fmtMonth(lang, p.month)}
                  </text>
                ) : null,
              )}
            </g>
          </svg>
        ) : (
          <div style={{ height }} />
        )}
        {tip && active != null ? (
          <div
            className="pointer-events-none absolute z-10 min-w-32 rounded-lg border border-border bg-popover px-3 py-2 text-sm shadow-raised"
            style={{
              left: Math.min(Math.max(m.left + x(active) - 64, 0), Math.max(width - 150, 0)),
              top: tip.avg != null ? Math.max(m.top + y(tip.avg) - 72, 0) : m.top,
            }}
          >
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="h-0.5 w-3 rounded bg-[var(--chart-1)]" />
              <span className="tabular text-[15px] font-semibold">
                {tip.avg != null ? fmtNumber(lang, tip.avg, 1) : t.dashboard.suppressed}
              </span>
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {fmtMonth(lang, tip.month)}
              {tip.n != null ? ` · ${t.dashboard.n(tip.n)}` : ""}
            </div>
          </div>
        ) : null}
      </div>
      <div className="mt-1 flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => setTable((v) => !v)} aria-expanded={table}>
          {table ? t.staff.detail.hideValues : t.staff.detail.showValues}
        </Button>
      </div>
      {table ? (
        <div className="mt-2 overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">{t.dashboard.period}</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">QL2</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">n</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {points.map((p) => (
                <tr key={p.month}>
                  <td className="px-3 py-2">{fmtMonth(lang, p.month)}</td>
                  <td className="tabular px-3 py-2 text-right font-semibold">
                    {p.avg != null ? fmtNumber(lang, p.avg, 1) : <span className="font-normal text-muted-foreground">{t.dashboard.suppressed}</span>}
                  </td>
                  <td className="tabular px-3 py-2 text-right text-muted-foreground">{p.n ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  )
}
