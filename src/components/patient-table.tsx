"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ChevronRight, Search } from "lucide-react"
import { cn } from "cn"
import { FollowupBadge } from "@/components/status"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Segmented, SegmentedItem } from "@/components/ui/segmented"
import { fmtNumber } from "@/lib/format"
import { useLang, useT } from "@/lib/i18n/client"
import type { MyPatientRow } from "@/lib/server/data"

type Filter = "all" | "alerts" | "calls" | "pending"

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()

/** Évolution de l'état global : premier → dernier passage, l'écart en mots et non en couleur seule. */
function QolCell({ first, last }: { first: number | null; last: number | null }) {
  const lang = useLang()
  const t = useT()
  if (last == null) return <span className="text-muted-foreground">{t.staff.patients.none}</span>
  if (first == null || first === last)
    return <span className="tabular font-medium">{fmtNumber(lang, last, 0)}</span>
  const delta = last - first
  return (
    <span className="tabular inline-flex items-baseline gap-1.5 whitespace-nowrap">
      <span className="text-muted-foreground">{fmtNumber(lang, first, 0)}</span>
      <span aria-hidden="true" className="text-muted-foreground">
        ›
      </span>
      <span className="font-semibold">{fmtNumber(lang, last, 0)}</span>
      <span className={cn("text-xs", delta <= -10 ? "font-semibold text-destructive" : "text-muted-foreground")}>
        ({delta > 0 ? "+" : ""}
        {fmtNumber(lang, delta, 0)})
      </span>
    </span>
  )
}

export function PatientTable({ rows, clinical }: { rows: MyPatientRow[]; clinical: boolean }) {
  const t = useT()
  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>("all")

  const counts = useMemo(
    () => ({
      all: rows.length,
      alerts: rows.filter((r) => (r.open_alerts ?? 0) > 0).length,
      calls: rows.filter((r) => r.followup_status === "to_call").length,
      pending: rows.filter((r) => r.pending_count > 0).length,
    }),
    [rows],
  )

  const shown = useMemo(() => {
    const q = norm(query.trim())
    return rows.filter((r) => {
      if (q && !norm(`${r.first_name} ${r.last_name}`).includes(q) && !norm(`${r.last_name} ${r.first_name}`).includes(q))
        return false
      if (filter === "alerts") return (r.open_alerts ?? 0) > 0
      if (filter === "calls") return r.followup_status === "to_call"
      if (filter === "pending") return r.pending_count > 0
      return true
    })
  }, [rows, query, filter])

  const filters: Filter[] = clinical ? ["all", "alerts", "calls", "pending"] : ["all", "calls", "pending"]

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.staff.patients.search}
            aria-label={t.staff.patients.search}
            className="pl-9"
          />
        </div>
        <div className="-mx-1 overflow-x-auto px-1 pb-1">
          <Segmented value={filter} onValueChange={(v) => setFilter(v as Filter)} aria-label={t.common.search}>
            {filters.map((f) => (
              <SegmentedItem key={f} value={f}>
                {t.staff.patients.filters[f]}
                <span className="tabular text-xs font-medium text-muted-foreground">{counts[f]}</span>
              </SegmentedItem>
            ))}
          </Segmented>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {t.common.patients(shown.length)}
      </p>

      {shown.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
          {t.common.noResults}
        </p>
      ) : (
        <>
          {/* Grand écran : un tableau ; chaque ligne ouvre la fiche. */}
          <div className="hidden overflow-hidden rounded-card border border-border bg-card md:block">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t.staff.patients.colPatient}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t.staff.patients.colStage}</th>
                  {clinical ? (
                    <>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        <abbr title={t.staff.patients.qolHelp} className="no-underline">
                          {t.staff.patients.colQol}
                        </abbr>
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">{t.staff.patients.colK10}</th>
                      <th scope="col" className="px-4 py-2.5 font-medium">{t.staff.patients.colAlerts}</th>
                    </>
                  ) : null}
                  <th scope="col" className="px-4 py-2.5 font-medium">{t.staff.patients.colQuestionnaires}</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">{t.staff.patients.colPresence}</th>
                  <th scope="col" className="w-8 px-2 py-2.5">
                    <span className="sr-only">{t.common.open}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shown.map((r) => {
                  const href = `/coordination/patients/${r.patient_id}`
                  return (
                    <tr key={r.patient_id} className="group relative transition-colors hover:bg-accent">
                      <th scope="row" className="px-4 py-3 text-left font-semibold">
                        <Link href={href} className="outline-none after:absolute after:inset-0 focus-visible:underline">
                          {r.last_name.toUpperCase()} {r.first_name}
                        </Link>
                      </th>
                      <td className="px-4 py-3 text-muted-foreground">{r.stage ?? t.staff.patients.none}</td>
                      {clinical ? (
                        <>
                          <td className="px-4 py-3">
                            <QolCell first={r.ql2_first} last={r.ql2_last} />
                          </td>
                          <td className="tabular px-4 py-3 text-right">{r.k10_last ?? <span className="text-muted-foreground">—</span>}</td>
                          <td className="px-4 py-3">
                            {r.open_alerts ? <Badge variant="destructive">{r.open_alerts}</Badge> : <span className="text-muted-foreground">—</span>}
                          </td>
                        </>
                      ) : null}
                      <td className="px-4 py-3">
                        {r.overdue_count ? (
                          <Badge variant="warning">{t.staff.patients.overdue(r.overdue_count)}</Badge>
                        ) : r.pending_count ? (
                          <span>{t.staff.patients.pending(r.pending_count)}</span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <FollowupBadge status={r.followup_status} t={t} />
                      </td>
                      <td className="px-2 py-3 text-muted-foreground">
                        <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Petit écran : une rangée par patient, les mêmes informations empilées. */}
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card md:hidden">
            {shown.map((r) => (
              <li key={r.patient_id}>
                <Link
                  href={`/coordination/patients/${r.patient_id}`}
                  className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">
                      {r.last_name.toUpperCase()} {r.first_name}
                    </span>
                    <span className="block text-sm text-muted-foreground">{r.stage ?? t.staff.patients.none}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {clinical && r.open_alerts ? (
                        <Badge variant="destructive">
                          {t.staff.patients.colAlerts} {r.open_alerts}
                        </Badge>
                      ) : null}
                      {r.overdue_count ? (
                        <Badge variant="warning">{t.staff.patients.overdue(r.overdue_count)}</Badge>
                      ) : r.pending_count ? (
                        <Badge variant="info">{t.staff.patients.pending(r.pending_count)}</Badge>
                      ) : null}
                      <FollowupBadge status={r.followup_status} t={t} />
                    </span>
                    {clinical && r.ql2_last != null ? (
                      <span className="mt-1.5 block text-sm">
                        <span className="text-muted-foreground">{t.staff.patients.colQol} </span>
                        <QolCell first={r.ql2_first} last={r.ql2_last} />
                      </span>
                    ) : null}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
