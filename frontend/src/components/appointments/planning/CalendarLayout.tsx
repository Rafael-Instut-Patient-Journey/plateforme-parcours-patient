import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useId, type ReactNode } from "react";
import { cn } from "cn";

import { useMediaQuery } from "../../../lib/hooks/useMediaQuery";
import { ResizableSplit } from "../../layout/ResizableSplit";

type Props = {
  /** Names the saved width of the side panel on a laptop. */
  id: string;
  /** The panel's content; `compact` when it is folded above the agenda rather than beside it. */
  side: (compact: boolean) => ReactNode;
  main: ReactNode;
  defaultSide?: number;
  /** What the folded panel holds, read before its summary (e.g. "Date and practitioners"). */
  label: string;
  /** One line saying what the panel is set to, shown while it is folded ("3 practitioners · Thursday 3 Dec"). */
  summary: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  className?: string;
};

/**
 * A calendar with its side panel (a small month, who to show). On a laptop they sit side by side with
 * a handle between them. On tablets and phones the agenda comes first: the panel folds into one line
 * above it that says what it is set to, and opens in place.
 */
export function CalendarLayout({ id, side, main, defaultSide, label, summary, open, onOpenChange, className }: Props) {
  const wide = useMediaQuery("(min-width: 1024px)");
  const panelId = useId();
  if (wide) {
    const aside = (
      <aside
        className="flex min-h-0 min-w-0 flex-1 flex-col gap-4 rounded-card border border-border bg-card p-4 shadow-card"
        aria-label={label}
      >
        {side(false)}
      </aside>
    );
    return <ResizableSplit id={id} defaultSide={defaultSide} side={aside} main={main} className={className} />;
  }
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div className="rounded-card border border-border bg-card shadow-card">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onOpenChange(!open)}
          className="flex min-h-12 w-full items-center gap-3 rounded-card px-4 py-2 text-left focus-visible:outline-2 focus-visible:outline-ring"
        >
          <SlidersHorizontal className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="sr-only">{label} · </span>
            <span className="block text-sm font-medium break-words first-letter:uppercase">{summary}</span>
          </span>
          <ChevronDown
            className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
        <aside id={panelId} hidden={!open} aria-label={label} className="border-t border-border p-4">
          {open && side(true)}
        </aside>
      </div>
      {main}
    </div>
  );
}
