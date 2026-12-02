import type { LucideIcon } from "lucide-react";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

type Props = {
  to: string;
  icon: LucideIcon;
  title: string;
  detail?: string;
  /** A count shown at the end of the row, e.g. 3 open tasks. */
  count?: number;
};

/** One thing to look at or do, in a list of them: the whole row is the link. */
export function ActionRow({ to, icon: Icon, title, detail, count }: Props) {
  return (
    <li>
      <Link to={to} className="rf-row-link">
        <span className="rf-row-link__icon" aria-hidden="true">
          <Icon size={20} strokeWidth={1.75} />
        </span>
        <span className="rf-row-link__text">
          <span className="rf-row-link__title">{title}</span>
          {detail && <span className="rf-row-link__detail">{detail}</span>}
        </span>
        {count !== undefined && count > 0 && (
          <span className="rf-row-link__count" aria-hidden="true">
            {count}
          </span>
        )}
        <ChevronRight className="rf-row-link__chevron" size={18} strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </li>
  );
}
