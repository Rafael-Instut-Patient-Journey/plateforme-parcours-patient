"use client"

import { useMemo, useState } from "react"
import { ChevronDown, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { pick } from "@/lib/i18n"
import { useLang, useT } from "@/lib/i18n/client"
import type { FaqEntry } from "@/lib/types"

function normalize(s: string) {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
}

/** FAQ en accordéon natif (details/summary) avec un filtre instantané. */
export function FaqList({ entries }: { entries: FaqEntry[] }) {
  const t = useT()
  const lang = useLang()
  const [query, setQuery] = useState("")

  const items = useMemo(
    () =>
      entries.map((e) => ({
        id: e.id,
        category: e.category,
        question: pick(lang, e.question, e.question_en),
        answer: pick(lang, e.answer, e.answer_en),
      })),
    [entries, lang],
  )
  const q = normalize(query.trim())
  const shown = q ? items.filter((i) => normalize(`${i.question} ${i.answer}`).includes(q)) : items
  const groups = new Map<string, typeof shown>()
  for (const i of shown) groups.set(i.category ?? "", [...(groups.get(i.category ?? "") ?? []), i])

  if (!entries.length) return <p className="text-sm text-muted-foreground">{t.faq.empty}</p>

  return (
    <div>
      <div className="relative mb-6 max-w-md">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t.faq.filter}
          aria-label={t.faq.filter}
          className="pl-9"
        />
      </div>
      <p aria-live="polite" className="sr-only">
        {q ? `${shown.length}` : ""}
      </p>
      {shown.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.common.noResults}</p>
      ) : (
        <div className="flex flex-col gap-8">
          {[...groups.entries()].map(([category, list]) => (
            <section key={category || "other"} aria-label={category || t.faq.other}>
              {groups.size > 1 ? (
                <h2 className="mb-2 text-sm font-semibold text-muted-foreground first-letter:uppercase">{category || t.faq.other}</h2>
              ) : null}
              <div className="divide-y divide-border rounded-card border border-border bg-card">
                {list.map((item) => (
                  <details key={item.id} className="group" open={Boolean(q)}>
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-4 py-3 text-[15px] font-semibold outline-none hover:bg-accent/50 focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                      {item.question}
                      <ChevronDown
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <p className="reading px-4 pb-4 text-[15px] whitespace-pre-line text-foreground/85">{item.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {items.some((i) => /\[[^\]]+\]/.test(i.answer)) ? (
        <p className="mt-6 text-xs text-muted-foreground">{t.faq.toConfirm}</p>
      ) : null}
    </div>
  )
}
