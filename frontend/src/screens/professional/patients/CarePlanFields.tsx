import { Check } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

import { TextField } from "../../../components/forms/TextField";
import { FieldLegend, FieldSet } from "@/components/ui/field";
import { DISCIPLINES, GOALS, MAX_DISCIPLINES, MAX_GOALS, type Goal } from "../../../lib/carePlan";

type Props = {
  goals: Goal[];
  disciplines: string[];
  onGoalsChange: (goals: Goal[]) => void;
  onDisciplinesChange: (disciplines: string[]) => void;
};

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((other) => other !== item) : [...list, item];
}

/**
 * One option of a multiple choice, drawn like a choice chip: a native checkbox (so the browser
 * handles keyboard, form and disabled behaviour) with a tick that shows when it is picked.
 */
function CheckChip({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  return (
    <label className="relative inline-flex">
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={onChange} />
      <span
        className={cn(
          "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border-strong bg-card px-4 font-medium text-foreground transition-colors",
          "hover:bg-accent peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background",
          "peer-checked:border-selected-border peer-checked:bg-selected peer-checked:font-semibold peer-checked:text-selected-foreground peer-checked:ring-1 peer-checked:ring-selected-border",
          "peer-disabled:cursor-not-allowed peer-disabled:opacity-50 peer-disabled:hover:bg-card",
        )}
      >
        {checked && <Check className="size-4 shrink-0" aria-hidden="true" />}
        {label}
      </span>
    </label>
  );
}

/** Up to three goals from the Institute's list and up to five disciplines from its catalogue. */
export function CarePlanFields({ goals, disciplines, onGoalsChange, onDisciplinesChange }: Props) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const shown = DISCIPLINES.filter((code) =>
    t(`carePlan.disciplines.${code}`).toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <>
      <FieldSet className="w-full min-w-0 gap-2">
        <FieldLegend className="text-base font-semibold">{t("carePlan.goalsLegend", { count: MAX_GOALS })}</FieldLegend>
        <div className="flex flex-wrap gap-2">
          {GOALS.map((goal) => (
            <CheckChip
              key={goal}
              label={t(`carePlan.goals.${goal}`)}
              checked={goals.includes(goal)}
              disabled={!goals.includes(goal) && goals.length >= MAX_GOALS}
              onChange={() => onGoalsChange(toggle(goals, goal))}
            />
          ))}
        </div>
      </FieldSet>
      <FieldSet className="w-full min-w-0 gap-3">
        <FieldLegend className="mb-0 text-base font-semibold">
          {t("carePlan.disciplinesLegend", { count: MAX_DISCIPLINES })}
        </FieldLegend>
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {t("carePlan.chosen", { count: disciplines.length, max: MAX_DISCIPLINES })}
        </p>
        <TextField label={t("carePlan.search")} value={search} onChange={(event) => setSearch(event.target.value)} />
        <div className="flex max-h-80 flex-wrap gap-2 overflow-y-auto p-1">
          {shown.map((code) => (
            <CheckChip
              key={code}
              label={t(`carePlan.disciplines.${code}`)}
              checked={disciplines.includes(code)}
              disabled={!disciplines.includes(code) && disciplines.length >= MAX_DISCIPLINES}
              onChange={() => onDisciplinesChange(toggle(disciplines, code))}
            />
          ))}
        </div>
      </FieldSet>
    </>
  );
}
