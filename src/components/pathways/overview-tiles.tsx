import Link from "next/link";
import type { LucideIcon } from "lucide-react";

type Tile = { href: string; label: string; value: number; detail?: string; icon: LucideIcon };

/** Headline counters of the pathway work (coordination and secretariat home pages). */
export function OverviewTiles({ tiles }: { tiles: Tile[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="À traiter">
      {tiles.map(({ href, label, value, detail, icon: Icon }) => (
        <li key={label}>
          <Link
            href={href}
            className="bg-card hover:border-primary/40 focus-visible:ring-ring/50 flex h-full items-center gap-3 rounded-xl border p-4 outline-none focus-visible:ring-3"
          >
            <span className="bg-secondary text-primary flex size-10 shrink-0 items-center justify-center rounded-full">
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl leading-tight font-semibold">{value}</span>
              <span className="text-muted-foreground block text-sm">{label}</span>
              {detail ? (
                <span className="text-muted-foreground block text-xs">{detail}</span>
              ) : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
