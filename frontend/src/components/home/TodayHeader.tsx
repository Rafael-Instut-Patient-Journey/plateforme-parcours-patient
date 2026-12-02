import type { ReactNode } from "react";

import { formatWeekday } from "../../lib/format";
import { usePageTitle } from "../../lib/hooks/usePageTitle";

type Props = {
  /** The greeting, e.g. "Bonjour, Camille." Also the page's heading. */
  greeting: string;
  /** One factual line about the day, not a slogan. */
  summary?: ReactNode;
  /** The browser-tab title. */
  documentTitle: string;
};

/** The top of a home page: today's date, a greeting, and what the day holds. */
export function TodayHeader({ greeting, summary, documentTitle }: Props) {
  usePageTitle(documentTitle);
  return (
    <header className="mb-8 grid max-w-3xl gap-2">
      <p className="text-sm font-medium text-muted-foreground first-letter:uppercase">
        {formatWeekday(new Date().toISOString())}
      </p>
      <h1 className="text-3xl leading-tight font-semibold tracking-tighter md:text-4xl">{greeting}</h1>
      {summary && <p className="mt-1 max-w-prose text-base leading-relaxed text-muted-foreground">{summary}</p>}
    </header>
  );
}
