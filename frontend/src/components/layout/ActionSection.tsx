import { useEffect, useRef, useState, useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "cn";

import { Button } from "../forms/Button";

type Props = {
  /** The heading's id, which names the section. */
  id: string;
  title: string;
  /** Where things stand, in a line or two under the title. */
  summary?: ReactNode;
  /** What the button that opens the form says, e.g. "Noter un appel". */
  action?: ReactNode;
  /** The form, shown only once asked for. `close` puts it away and returns to the button. */
  form?: (close: () => void) => ReactNode;
  children?: ReactNode;
  className?: string;
};

/**
 * A part of a patient's page whose form opens on demand: the page shows where things stand, and
 * a form takes room only while someone is filling it in.
 */
export function ActionSection({ id, title, summary, action, form, children, className }: Props) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // Whoever opened the form is about to fill it in: start them on its first field, and bring them
  // back to the button once it's put away.
  useEffect(() => {
    if (!open) return;
    const button = buttonRef.current;
    panelRef.current?.querySelector<HTMLElement>("select, input, textarea, [role=radio]")?.focus();
    return () => button?.focus();
  }, [open]);

  return (
    <section className={cn("flex min-w-0 flex-col gap-4", className)} aria-labelledby={id}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className={cn("flex min-w-0 flex-1 flex-col gap-1", summary ? "basis-56" : "basis-32")}>
          <h2 id={id} tabIndex={-1} className="text-lg font-semibold tracking-tight outline-none">
            {title}
          </h2>
          {summary}
        </div>
        {form && (
          <Button
            ref={buttonRef}
            variant="secondary"
            className="h-auto min-h-11 max-w-full py-2 whitespace-normal"
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? t("common.close") : action}
          </Button>
        )}
      </div>
      {form && open && (
        <div ref={panelRef} id={panelId} className="rounded-lg bg-muted/50 p-4 md:p-5">
          {form(() => setOpen(false))}
        </div>
      )}
      {children}
    </section>
  );
}
