import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { addDays, parseDateParam, toDateParam } from "@/lib/dates";

/** Previous / today / next day links for an agenda page. */
export function DayNav({
  basePath,
  date,
  isToday,
}: {
  basePath: string;
  date: string;
  isToday: boolean;
}) {
  const current = parseDateParam(date) ?? new Date();
  const href = (d: Date) => `${basePath}?date=${toDateParam(d)}`;
  return (
    <nav aria-label="Changer de jour" className="flex items-center gap-1">
      <Button asChild variant="outline" size="icon">
        <Link href={href(addDays(current, -1))} aria-label="Jour précédent">
          <ChevronLeft aria-hidden />
        </Link>
      </Button>
      <Button asChild variant={isToday ? "secondary" : "outline"}>
        <Link href={basePath} aria-current={isToday ? "date" : undefined}>
          Aujourd&apos;hui
        </Link>
      </Button>
      <Button asChild variant="outline" size="icon">
        <Link href={href(addDays(current, 1))} aria-label="Jour suivant">
          <ChevronRight aria-hidden />
        </Link>
      </Button>
    </nav>
  );
}
