"use client";

import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { usePublishedFaq } from "../../../api/faq";
import { QueryState } from "../../../components/feedback/QueryState";
import { PageHeader } from "../../../components/layout/PageHeader";

export function FaqPage() {
  const { t } = useTranslation();
  const faq = usePublishedFaq();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("faq.title")} />

      <p className="mb-6 text-lg leading-relaxed text-muted-foreground">{t("faq.intro")}</p>

      <QueryState query={faq} empty={{ isEmpty: (categories) => categories.length === 0, title: t("faq.empty") }}>
        {(categories) =>
          categories.map((category) => (
            <section key={category.id} className="mb-8" aria-labelledby={`faq-${category.id}`}>
              <h2 id={`faq-${category.id}`} className="mb-4 text-xl font-semibold tracking-tight">
                {category.name}
              </h2>

              <div className="flex flex-col gap-3">
                {category.entries.map((entry) => (
                  <details
                    key={entry.id}
                    className="group rounded-card border border-border bg-card transition-colors open:border-border-strong"
                  >
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-card px-5 py-3 font-semibold [&::-webkit-details-marker]:hidden">
                      {entry.question}
                      <ChevronDown
                        className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="px-5 pb-5 leading-relaxed text-muted-foreground">{entry.answer}</div>
                  </details>
                ))}
              </div>
            </section>
          ))
        }
      </QueryState>
    </div>
  );
}
