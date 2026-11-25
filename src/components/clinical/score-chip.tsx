import type { MeasureType } from "@/generated/prisma/enums";
import {
  MEASURE_META,
  formatMeasureValue,
  interpretScore,
  type ScoreTone,
} from "@/modules/clinical/measures";
import { cn } from "@/lib/utils";

export const TONE_STYLES: Record<ScoreTone, string> = {
  ok: "bg-success-soft text-success",
  warn: "bg-warning-soft text-warning",
  alert: "bg-destructive/10 text-destructive",
};

/** "HADS-A 9/21 · symptomatologie douteuse", coloured by its validated band. */
export function ScoreChip({ type, value }: { type: MeasureType; value: number }) {
  const meta = MEASURE_META[type];
  const band = interpretScore(type, value);
  return (
    <span
      className={cn(
        "inline-flex flex-wrap items-baseline gap-x-1 rounded-md px-2 py-0.5 text-xs",
        band ? TONE_STYLES[band.tone] : "bg-muted text-foreground",
      )}
    >
      <span className="font-medium">{meta.short ?? meta.label}</span>
      <span className="tabular-nums">{formatMeasureValue({ type, value, value2: null })}</span>
      {band ? <span>· {band.label}</span> : null}
    </span>
  );
}
