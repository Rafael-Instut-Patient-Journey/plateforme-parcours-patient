import { BarChart3 } from "lucide-react"
import { cn } from "cn"
import { MonthlyTrend, PeriodFrame } from "@/components/dashboard-charts"
import { EmptyState } from "@/components/notice"
import { SectionTitle } from "@/components/page-header"
import { fmtNumber } from "@/lib/format"
import { pick, type Dict, type Lang } from "@/lib/i18n"
import type { Dashboard } from "@/lib/server/data"

type Row = { key: string; label: string; value: number | null; suppressed: boolean; n?: number | null }

/** Rangées de barres horizontales : valeur au bout de la barre, piste discrète, « moins de 5 » en mots. */
function BarList({ rows, max, digits = 0, t, lang }: { rows: Row[]; max: number; digits?: number; t: Dict; lang: Lang }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => {
        const pct = r.value != null ? Math.max(0, Math.min(100, (r.value / max) * 100)) : 0
        return (
          <li key={r.key} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
            <span className="text-sm text-pretty">{r.label}</span>
            {r.suppressed || r.value == null ? (
              <span className="text-sm text-muted-foreground italic" title={t.dashboard.suppressedHelp}>
                {r.suppressed ? t.dashboard.suppressed : "—"}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span className="relative h-2.5 flex-1 rounded-r-[4px] bg-muted">
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-[4px] bg-[var(--chart-1)]"
                    style={{ width: `${pct}%` }}
                  />
                </span>
                <span className="tabular w-10 shrink-0 text-right text-sm font-semibold">{fmtNumber(lang, r.value, digits)}</span>
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

/** Début et dernier passage, sur une même échelle 0-100 : un point creux, un point plein. */
function ChangeList({ rows, t, lang }: { rows: Dashboard["change"]; t: Dict; lang: Lang }) {
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => {
        const label = pick(lang, r.label, r.label_en)
        if (r.suppressed || r.first_avg == null || r.last_avg == null)
          return (
            <li key={r.scale} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]">
              <span className="text-sm">{label}</span>
              <span className="text-sm text-muted-foreground italic">{t.dashboard.suppressed}</span>
            </li>
          )
        const lo = Math.min(r.first_avg, r.last_avg)
        const hi = Math.max(r.first_avg, r.last_avg)
        const delta = r.last_avg - r.first_avg
        return (
          <li
            key={r.scale}
            className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]"
            aria-label={`${label} : ${t.dashboard.first} ${fmtNumber(lang, r.first_avg, 0)}, ${t.dashboard.last} ${fmtNumber(lang, r.last_avg, 0)}`}
          >
            <span className="text-sm">{label}</span>
            <span className="flex items-center gap-2">
              <span className="relative h-4 flex-1" aria-hidden="true">
                <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-border" />
                <span
                  className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-[var(--chart-1)]/40"
                  style={{ left: `${lo}%`, width: `${hi - lo}%` }}
                />
                <span
                  className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--chart-1)] bg-card"
                  style={{ left: `${r.first_avg}%` }}
                />
                <span
                  className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--chart-1)] ring-2 ring-card"
                  style={{ left: `${r.last_avg}%` }}
                />
              </span>
              <span className="tabular w-16 shrink-0 text-right text-sm">
                <span className="font-semibold">{fmtNumber(lang, r.last_avg, 0)}</span>
                <span className="ml-1 text-xs text-muted-foreground">
                  ({delta > 0 ? "+" : ""}
                  {fmtNumber(lang, delta, 0)})
                </span>
              </span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function Panel({ id, title, lead, children, className }: { id: string; title: string; lead?: string; children: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn("rounded-card border border-border bg-card p-4 sm:p-6", className)}>
      <SectionTitle id={id} className="mb-1">
        {title}
      </SectionTitle>
      {lead ? <p className="mb-5 text-sm text-muted-foreground">{lead}</p> : <div className="mb-4" />}
      {children}
    </section>
  )
}

/** Indicateurs anonymisés (D5), partagés entre l'administration et les soignants. */
export function DashboardView({ d, t, lang, actions }: { d: Dashboard; t: Dict; lang: Lang; actions?: React.ReactNode }) {
  const functional = d.qol.filter((q) => q.direction !== "symptom")
  const symptoms = d.qol.filter((q) => q.direction === "symptom")
  const changeFunctional = d.change.filter((q) => q.direction !== "symptom")
  const changeSymptoms = d.change.filter((q) => q.direction === "symptom")
  const toRows = (list: Dashboard["qol"]): Row[] =>
    list.map((q) => ({ key: q.scale, label: pick(lang, q.label, q.label_en), value: q.avg, suppressed: q.suppressed, n: q.n }))

  const figures = [
    { label: t.dashboard.cohort, value: fmtNumber(lang, d.cohort), help: t.dashboard.cohortHelp },
    { label: t.dashboard.respondents, value: fmtNumber(lang, d.patients_in_period), help: t.dashboard.months(d.period.months) },
    { label: t.dashboard.passes, value: fmtNumber(lang, d.responses_in_period), help: t.dashboard.months(d.period.months) },
    {
      label: t.dashboard.satisfaction,
      value: d.satisfaction.score != null ? `${fmtNumber(lang, d.satisfaction.score, 0)}/100` : t.dashboard.suppressed,
      help: t.dashboard.satisfactionHelp,
    },
  ]

  const empty = d.responses_in_period === 0

  return (
    <PeriodFrame months={d.period.months} actions={actions}>
      {/* Bandeau de chiffres : une seule surface, des filets entre les valeurs. */}
      <dl className="mb-8 grid grid-cols-2 overflow-hidden rounded-card border border-border bg-card lg:grid-cols-4">
        {figures.map((f, i) => (
          <div
            key={f.label}
            className={cn(
              "flex flex-col gap-1 px-4 py-4 sm:px-6 sm:py-5",
              i % 2 === 1 && "border-l border-border",
              i >= 2 && "border-t border-border lg:border-t-0",
              i === 2 && "lg:border-l",
            )}
          >
            <dt className="text-sm text-muted-foreground first-letter:uppercase">{f.label}</dt>
            <dd className="text-[28px] leading-none font-semibold tracking-tight sm:text-[32px]">{f.value}</dd>
            <dd className="text-xs text-muted-foreground">{f.help}</dd>
          </div>
        ))}
      </dl>

      {empty ? (
        <EmptyState icon={<BarChart3 />} title={t.dashboard.none} />
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel id="d-trend" title={t.dashboard.trend} lead={t.dashboard.trendLead} className="xl:col-span-2">
            {d.trend.length ? <MonthlyTrend points={d.trend} /> : <p className="text-sm text-muted-foreground">{t.dashboard.none}</p>}
          </Panel>

          <Panel id="d-qol" title={t.dashboard.qol} lead={t.dashboard.qolLead}>
            <h3 className="mb-3 text-sm font-semibold">
              {t.dashboard.functional} <span className="font-normal text-muted-foreground">· {t.dashboard.functionalHelp}</span>
            </h3>
            <BarList rows={toRows(functional)} max={100} t={t} lang={lang} />
            <h3 className="mt-7 mb-3 text-sm font-semibold">
              {t.dashboard.symptoms} <span className="font-normal text-muted-foreground">· {t.dashboard.symptomsHelp}</span>
            </h3>
            <BarList rows={toRows(symptoms)} max={100} t={t} lang={lang} />
          </Panel>

          <Panel id="d-change" title={t.dashboard.change} lead={t.dashboard.changeLead}>
            {d.change.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.dashboard.none}</p>
            ) : (
              <>
                <p className="mb-4 flex items-center gap-4 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full border-2 border-[var(--chart-1)] bg-card" aria-hidden="true" />
                    {t.dashboard.first}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="size-2.5 rounded-full bg-[var(--chart-1)]" aria-hidden="true" />
                    {t.dashboard.last}
                  </span>
                </p>
                <h3 className="mb-3 text-sm font-semibold">
                  {t.dashboard.functional} <span className="font-normal text-muted-foreground">· {t.dashboard.functionalHelp}</span>
                </h3>
                <ChangeList rows={changeFunctional} t={t} lang={lang} />
                <h3 className="mt-7 mb-3 text-sm font-semibold">
                  {t.dashboard.symptoms} <span className="font-normal text-muted-foreground">· {t.dashboard.symptomsHelp}</span>
                </h3>
                <ChangeList rows={changeSymptoms} t={t} lang={lang} />
              </>
            )}
          </Panel>

          <Panel id="d-k10" title={t.dashboard.k10} lead={t.dashboard.k10Lead}>
            <BarList
              rows={d.k10.bands.map((b) => ({ key: b.band, label: t.k10Bands[b.band], value: b.zero ? 0 : b.n, suppressed: b.suppressed }))}
              max={Math.max(1, ...d.k10.bands.map((b) => b.n ?? 0))}
              t={t}
              lang={lang}
            />
            <p className="mt-4 text-xs text-muted-foreground">
              {t.dashboard.n(d.k10.n)}
              {d.k10.partial ? ` · ${t.dashboard.suppressedHelp}` : ""}
            </p>
          </Panel>

          <Panel id="d-followup" title={t.dashboard.followup} lead={t.dashboard.followupLead}>
            {d.followup.length ? (
              <BarList
                rows={d.followup.map((f) => ({ key: f.status, label: t.followupStatus[f.status], value: f.n, suppressed: f.suppressed }))}
                max={Math.max(1, ...d.followup.map((f) => f.n ?? 0))}
                t={t}
                lang={lang}
              />
            ) : (
              <p className="text-sm text-muted-foreground">{t.dashboard.none}</p>
            )}
          </Panel>

          <Panel id="d-sat" title={t.dashboard.satisfactionItems} lead={t.dashboard.satisfactionItemsLead} className="xl:col-span-2">
            {d.satisfaction.items.length ? (
              <BarList
                rows={d.satisfaction.items.map((s) => ({ key: s.code, label: pick(lang, s.label, s.label_en), value: s.avg, suppressed: s.suppressed }))}
                max={5}
                digits={1}
                t={t}
                lang={lang}
              />
            ) : (
              <p className="text-sm text-muted-foreground">{t.dashboard.none}</p>
            )}
          </Panel>
        </div>
      )}

      <section aria-labelledby="d-method" className="mt-10 max-w-3xl">
        <h2 id="d-method" className="mb-2 text-sm font-semibold">
          {t.dashboard.method}
        </h2>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          {t.dashboard.methodPoints.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>
    </PeriodFrame>
  )
}
