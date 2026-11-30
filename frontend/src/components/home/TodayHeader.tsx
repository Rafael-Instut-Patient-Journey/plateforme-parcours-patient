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
    <header className="rf-today">
      <p className="rf-today__date rf-capitalize">{formatWeekday(new Date().toISOString())}</p>
      <h1 className="rf-display-xl">{greeting}</h1>
      {summary && <p className="rf-today__summary">{summary}</p>}
    </header>
  );
}
