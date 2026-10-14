import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Shared empty state: a calm icon, a short title, an optional hint and action.
 * `compact` fits inside a card; the default stands alone on a page.
 */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center text-center",
        compact
          ? "gap-1.5 rounded-lg border border-dashed px-4 py-6"
          : "bg-card gap-2 rounded-xl border border-dashed px-6 py-12",
        className,
      )}
    >
      <span
        className={cn(
          "bg-muted text-muted-foreground mb-1 flex items-center justify-center rounded-full",
          compact ? "size-9" : "size-12",
        )}
      >
        <Icon className={compact ? "size-4" : "size-6"} aria-hidden />
      </span>
      <p className={cn("font-medium", compact && "text-sm")}>{title}</p>
      {description ? <p className="text-muted-foreground max-w-sm text-sm">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
