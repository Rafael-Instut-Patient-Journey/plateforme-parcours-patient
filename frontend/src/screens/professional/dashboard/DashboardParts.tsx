"use client";

import { Lock } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "cn";

import { formatNumber } from "../../../lib/format";

export const SECTION_TITLE = "text-base font-semibold tracking-tight";

/**
 * A figure the API withheld because too few patients are behind it. Shown as a deliberate state
 * (a lock and the reason), never as a broken number; nothing about the value is guessed.
 */
export function Suppressed({ minGroup, compact = false }: { minGroup: number; compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <span
      className={cn(
        "inline-flex gap-1.5 text-muted-foreground",
        compact ? "items-center text-sm" : "items-start text-base",
      )}
    >
      <Lock
        size={compact ? 14 : 16}
        strokeWidth={1.7}
        className={cn("shrink-0", !compact && "mt-1")}
        aria-hidden="true"
      />
      <span>
        <span className="font-medium text-foreground">{t("dashboard.hidden")}</span>
        {!compact && <span className="block text-xs">{t("dashboard.suppressedReason", { count: minGroup })}</span>}
        {compact && <span className="sr-only"> · {t("dashboard.suppressedReason", { count: minGroup })}</span>}
      </span>
    </span>
  );
}

/** One key figure: its name, the value (or the suppressed state) and a line of context. */
export function Figure({
  label,
  value,
  unit,
  note,
  minGroup,
  className,
}: {
  className?: string;
  label: string;
  value: number | null;
  unit?: string;
  note?: string;
  minGroup: number;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2 border-border px-5 py-5", className)}>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="flex min-h-12 items-end">
        {value === null ? (
          <Suppressed minGroup={minGroup} />
        ) : (
          <span className="text-3xl leading-none font-semibold tracking-tight tabular-nums lg:text-4xl">
            {formatNumber(value)}
            {unit && <span className="ms-1 text-sm font-normal tracking-normal text-muted-foreground">{unit}</span>}
          </span>
        )}
      </dd>
      {note && <dd className="text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

export function Panel({
  title,
  caption,
  className,
  level = 2,
  children,
}: {
  title: string;
  caption?: string;
  className?: string;
  /** 3 inside a section that already has its own heading. */
  level?: 2 | 3;
  children: ReactNode;
}) {
  const Heading = level === 3 ? "h3" : "h2";
  return (
    <section
      className={cn("flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 md:p-6", className)}
    >
      <header className="grid gap-1">
        <Heading className={SECTION_TITLE}>{title}</Heading>
        {caption && <p className="text-sm text-muted-foreground">{caption}</p>}
      </header>
      {children}
    </section>
  );
}
