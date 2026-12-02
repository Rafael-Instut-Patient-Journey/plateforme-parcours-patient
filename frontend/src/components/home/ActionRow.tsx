import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "cn";

import { Badge } from "@/components/ui/badge";

type Props = {
  to: string;
  icon: LucideIcon;
  title: string;
  detail?: string;
  /** A count shown at the end of the row, e.g. 3 open tasks. */
  count?: number;
  /** Lets a list tune the row's padding or height to its own layout. */
  className?: string;
};

/** One thing to look at or do, in a list of them: the whole row is the link. */
export function ActionRow({ to, icon: Icon, title, detail, count, className }: Props) {
  return (
    <li>
      <Link
        href={to}
        className={cn(
          "flex min-h-16 items-center gap-4 rounded-lg p-3 text-foreground no-underline transition-colors hover:bg-accent",
          className,
        )}
      >
        <span
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary"
          aria-hidden="true"
        >
          <Icon size={20} strokeWidth={1.75} />
        </span>
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="font-semibold">{title}</span>
          {detail && <span className="text-sm leading-snug text-muted-foreground">{detail}</span>}
        </span>
        {count !== undefined && count > 0 && (
          <Badge variant="count" aria-hidden="true">
            {count}
          </Badge>
        )}
        <ChevronRight className="shrink-0 text-muted-foreground" size={18} strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </li>
  );
}
