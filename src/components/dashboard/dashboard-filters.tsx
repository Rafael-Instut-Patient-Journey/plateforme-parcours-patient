"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { INSTITUTES, INSTITUTE_SHORT } from "@/lib/labels";

const ALL = "all";

type Option = { value: string; label: string };

function Segmented({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="bg-muted flex rounded-lg p-1 text-sm">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "rounded-md px-3 py-1.5 font-medium transition-colors",
            value === option.value
              ? "bg-card text-foreground shadow-xs"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/**
 * One filter row above everything it scopes. Filters live in the URL; while
 * the page reloads, the previous figures stay on screen.
 */
export function DashboardFilters({
  periods,
  doctors,
}: {
  periods: Option[];
  /** Omitted for doctors: their view is always limited to their patients. */
  doctors?: Option[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  const period = params.get("periode") ?? "6m";
  const institute = params.get("institut") ?? ALL;
  const doctor = params.get("soignant") ?? ALL;

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value === ALL || (key === "periode" && value === "6m")) next.delete(key);
    else next.set(key, value);
    const query = next.toString();
    startTransition(() =>
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false }),
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Segmented
        label="Période"
        options={periods}
        value={period}
        onChange={(v) => update("periode", v)}
      />
      <Segmented
        label="Institut"
        options={[
          { value: ALL, label: "Tous" },
          ...INSTITUTES.map((value) => ({ value, label: INSTITUTE_SHORT[value] })),
        ]}
        value={institute}
        onChange={(v) => update("institut", v)}
      />
      {doctors ? (
        <Select value={doctor} onValueChange={(v) => update("soignant", v)}>
          <SelectTrigger className="w-56" aria-label="Filtrer par soignant">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tous les soignants</SelectItem>
            {doctors.map((d) => (
              <SelectItem key={d.value} value={d.value}>
                {d.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
      <span
        className={cn(
          "text-muted-foreground flex items-center gap-1.5 text-xs transition-opacity",
          pending ? "opacity-100" : "opacity-0",
        )}
        aria-live="polite"
      >
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
        {pending ? "Mise à jour…" : ""}
      </span>
    </div>
  );
}
