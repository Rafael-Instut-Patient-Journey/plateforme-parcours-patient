"use client";

import { useMemo, useState } from "react";
import { ChevronDown, CircleHelp, Search, SearchX } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Input } from "@/components/ui/input";
import { matchesSearch } from "@/modules/faq/schemas";
import type { PublishedFaq } from "@/modules/faq/service";

/** Published FAQ with instant, accent-insensitive search (patients and doctors). */
export function FaqBrowser({ categories }: { categories: PublishedFaq }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () =>
      categories
        .map((category) => ({
          ...category,
          items: category.items.filter((item) => matchesSearch(item, query)),
        }))
        .filter((category) => category.items.length > 0),
    [categories, query],
  );
  const results = filtered.reduce((total, c) => total + c.items.length, 0);

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <div className="relative">
          <Search
            className="text-muted-foreground absolute top-1/2 left-3 size-5 -translate-y-1/2"
            aria-hidden
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher : horaires, rendez-vous, questionnaire…"
            aria-label="Rechercher dans la FAQ"
            className="h-12 pl-10 text-base"
          />
        </div>
        <p className="text-muted-foreground text-sm" aria-live="polite">
          {query.trim() ? `${results} résultat${results > 1 ? "s" : ""}` : ""}
        </p>
      </div>

      {filtered.length === 0 ? (
        query.trim() ? (
          <EmptyState
            icon={SearchX}
            title="Aucune réponse ne correspond à votre recherche"
            description="Essayez avec d'autres mots, ou posez votre question au secrétariat."
          />
        ) : (
          <EmptyState
            icon={CircleHelp}
            title="Aucune question publiée pour le moment"
            description="Pour toute question, n'hésitez pas à contacter le secrétariat."
          />
        )
      ) : (
        filtered.map((category) => (
          <section key={category.id} aria-labelledby={`faq-${category.id}`} className="space-y-2">
            <h2 id={`faq-${category.id}`} className="font-semibold">
              {category.name}
            </h2>
            <div className="bg-card divide-y rounded-xl border">
              {category.items.map((item) => (
                <details key={item.id} className="group" open={Boolean(query.trim())}>
                  <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 font-medium [&::-webkit-details-marker]:hidden">
                    <span className="flex-1">{item.question}</span>
                    <ChevronDown
                      className="text-muted-foreground size-5 shrink-0 transition-transform group-open:rotate-180"
                      aria-hidden
                    />
                  </summary>
                  <p className="text-muted-foreground px-4 pb-4 whitespace-pre-line">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
