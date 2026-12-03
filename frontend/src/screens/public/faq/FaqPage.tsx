"use client";

import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { usePublishedFaq } from "../../../api/faq";
import { QueryState } from "../../../components/feedback/QueryState";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";

/**
 * A trail that ends at an open speech bubble: questions waiting for their answers. Same drawing
 * family as the sign-in and patient home pictures. Decorative.
 */
function AnswersPicture({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 140" className={className} aria-hidden="true" focusable="false">
      <circle cx="176" cy="58" r="50" fill="currentColor" opacity="0.08" />
      <path
        d="M-6 128 C 40 128, 60 100, 96 96 S 138 92, 150 74"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.3"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M-6 128 C 40 128, 60 100, 96 96 S 138 92, 150 74"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.85"
        strokeWidth="2"
        strokeDasharray="2 9"
        strokeLinecap="round"
      />
      <g transform="translate(60 112) rotate(-18)" fill="currentColor" fillOpacity="0.45">
        <path d="M0 0 C -8 -10, -6 -22, 0 -28 C 6 -22, 8 -10, 0 0 Z" />
        <path d="M0 -6 C 10 -10, 16 -18, 18 -26 C 8 -24, 2 -16, 0 -6 Z" fillOpacity="0.7" />
      </g>
      <circle cx="96" cy="96" r="7" fill="var(--card)" stroke="currentColor" strokeWidth="2.5" />
      {/* The bubble. */}
      <path
        d="M150 26 h56 a14 14 0 0 1 14 14 v26 a14 14 0 0 1 -14 14 h-34 l-14 12 v-12 h-8 a14 14 0 0 1 -14 -14 v-26 a14 14 0 0 1 14 -14 Z"
        fill="var(--card)"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <g fill="currentColor">
        <circle cx="164" cy="53" r="4" />
        <circle cx="178" cy="53" r="4" fillOpacity="0.6" />
        <circle cx="192" cy="53" r="4" fillOpacity="0.35" />
      </g>
    </svg>
  );
}

export function FaqPage() {
  const { t } = useTranslation();
  const faq = usePublishedFaq();
  usePageTitle(t("faq.title"));

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 md:gap-10">
      <header className="flex flex-col gap-3">
        <p className="text-sm font-semibold text-primary">Institut Rafaël</p>
        <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("faq.title")}</h1>
        {/* "Click a question…" means nothing while none is published. */}
        {faq.data?.length !== 0 && (
          <p className="max-w-2xl text-lg leading-relaxed text-muted-foreground">{t("faq.intro")}</p>
        )}
      </header>

      <QueryState query={faq}>
        {(categories) =>
          categories.length === 0 ? (
            // Nothing published yet: say so warmly, and what will appear here.
            <section
              className="flex flex-col items-center gap-5 rounded-card bg-primary-soft px-6 py-10 text-center text-primary md:flex-row md:gap-8 md:px-10 md:text-left"
              aria-labelledby="faq-empty"
            >
              <AnswersPicture className="h-auto w-48 shrink-0 md:w-56" />
              <div className="flex flex-col gap-2">
                <h2 id="faq-empty" className="text-xl font-semibold tracking-tight text-foreground">
                  {t("faq.empty")}
                </h2>
                <p className="leading-relaxed text-muted-foreground">{t("faq.emptyHint")}</p>
              </div>
            </section>
          ) : (
            <div className="flex flex-col gap-10">
              {categories.map((category) => (
                <section key={category.id} aria-labelledby={`faq-${category.id}`}>
                  <h2 id={`faq-${category.id}`} className="mb-3 text-xl font-semibold tracking-tight">
                    {category.name}
                  </h2>

                  <div className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">
                    {category.entries.map((entry) => (
                      <details key={entry.id} className="group">
                        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium transition-colors hover:bg-accent [&::-webkit-details-marker]:hidden">
                          {entry.question}
                          <ChevronDown
                            className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none"
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </summary>
                        <div className="max-w-prose px-5 pb-5 leading-relaxed whitespace-pre-line text-muted-foreground">
                          {entry.answer}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )
        }
      </QueryState>
    </div>
  );
}
