import { useId } from "react";

import { ChoiceChip, ChoiceChips } from "@/components/ui/choice-chips";
import { FieldLegend, FieldSet } from "@/components/ui/field";

import { LEVELS } from "../../lib/sessionLevels";

type Props = {
  legend: string;
  /** One label per level, 0 to 4. */
  labels: readonly string[];
  value: number | null;
  onChange: (value: number) => void;
};

/** A 0–4 scale as five labelled choices, the way the Institute's grids are filled. */
export function LevelChoice({ legend, labels, value, onChange }: Props) {
  const legendId = useId();
  return (
    <FieldSet className="gap-2">
      <FieldLegend id={legendId} variant="label">
        {legend}
      </FieldLegend>
      <ChoiceChips
        aria-labelledby={legendId}
        value={value === null ? "" : String(value)}
        onValueChange={(next) => onChange(Number(next))}
      >
        {LEVELS.map((level) => (
          <ChoiceChip key={level} value={String(level)}>
            {labels[level]}
          </ChoiceChip>
        ))}
      </ChoiceChips>
    </FieldSet>
  );
}
