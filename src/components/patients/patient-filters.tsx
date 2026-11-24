import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { Institute } from "@/generated/prisma/enums";
import { INSTITUTES, INSTITUTE_SHORT } from "@/lib/labels";

type Props = {
  basePath: string;
  q?: string;
  institute?: Institute;
  archived?: boolean;
  showArchivedToggle?: boolean;
};

/** Plain GET form: works without JavaScript and keeps filters in the URL. */
export function PatientFilters({ basePath, q, institute, archived, showArchivedToggle }: Props) {
  const instituteLink = (value?: Institute) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (value) params.set("institut", value);
    if (archived) params.set("archives", "1");
    const query = params.toString();
    return query ? `${basePath}?${query}` : basePath;
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <form action={basePath} className="flex min-w-64 flex-1 gap-2" role="search">
        {institute ? <input type="hidden" name="institut" value={institute} /> : null}
        {archived ? <input type="hidden" name="archives" value="1" /> : null}
        <div className="relative flex-1">
          <Search
            className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
            aria-hidden
          />
          <Input
            name="q"
            defaultValue={q}
            placeholder="Nom, prénom, e-mail ou téléphone"
            aria-label="Rechercher un patient"
            className="pl-8"
          />
        </div>
        <Button type="submit" variant="secondary">
          Rechercher
        </Button>
      </form>

      <nav aria-label="Filtrer par institut" className="bg-muted flex rounded-lg p-1 text-sm">
        {[
          [undefined, "Tous"] as const,
          ...INSTITUTES.map((value) => [value, INSTITUTE_SHORT[value]] as const),
        ].map(([value, label]) => (
          <Link
            key={label}
            href={instituteLink(value)}
            aria-current={institute === value ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium",
              institute === value
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>

      {showArchivedToggle ? (
        <Link
          href={`${basePath}?${new URLSearchParams({
            ...(q ? { q } : {}),
            ...(institute ? { institut: institute } : {}),
            ...(archived ? {} : { archives: "1" }),
          }).toString()}`}
          className="text-primary text-sm font-medium hover:underline"
        >
          {archived ? "Voir les patients actifs" : "Voir les patients archivés"}
        </Link>
      ) : null}
    </div>
  );
}
