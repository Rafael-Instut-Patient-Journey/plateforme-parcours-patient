import { z } from "zod";
import type { MeasureType } from "@/generated/prisma/enums";

export type MeasureMeta = {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  integer: boolean;
  /** For fatigue and pain, a decrease is an improvement. */
  lowerIsBetter?: boolean;
  /** Second value (diastolic pressure). */
  secondary?: { label: string; min: number; max: number };
  primaryLabel?: string;
};

export const MEASURE_TYPES: MeasureType[] = [
  "WEIGHT",
  "BLOOD_PRESSURE",
  "HEART_RATE",
  "FATIGUE",
  "PAIN",
  "PHYSICAL_ACTIVITY",
];

export const MEASURE_META: Record<MeasureType, MeasureMeta> = {
  WEIGHT: { label: "Poids", unit: "kg", min: 20, max: 300, step: 0.1, integer: false },
  BLOOD_PRESSURE: {
    label: "Tension artérielle",
    unit: "mmHg",
    min: 60,
    max: 250,
    step: 1,
    integer: true,
    primaryLabel: "Systolique",
    secondary: { label: "Diastolique", min: 30, max: 150 },
  },
  HEART_RATE: {
    label: "Fréquence cardiaque",
    unit: "bpm",
    min: 30,
    max: 220,
    step: 1,
    integer: true,
  },
  FATIGUE: {
    label: "Fatigue",
    unit: "/10",
    min: 0,
    max: 10,
    step: 1,
    integer: true,
    lowerIsBetter: true,
  },
  PAIN: {
    label: "Douleur",
    unit: "/10",
    min: 0,
    max: 10,
    step: 1,
    integer: true,
    lowerIsBetter: true,
  },
  PHYSICAL_ACTIVITY: {
    label: "Activité physique",
    unit: "min/sem.",
    min: 0,
    max: 2000,
    step: 5,
    integer: true,
  },
};

const toNumber = (raw: string | undefined) =>
  raw === undefined || raw.trim() === "" ? undefined : Number(raw.trim().replace(",", "."));

function checkRange(
  ctx: z.RefinementCtx,
  path: string,
  value: number | undefined,
  range: { min: number; max: number },
  integer: boolean,
  label: string,
) {
  if (value === undefined || Number.isNaN(value)) {
    ctx.addIssue({ code: "custom", path: [path], message: `${label} : valeur requise` });
  } else if (value < range.min || value > range.max) {
    ctx.addIssue({
      code: "custom",
      path: [path],
      message: `${label} : entre ${range.min} et ${range.max}`,
    });
  } else if (integer && !Number.isInteger(value)) {
    ctx.addIssue({ code: "custom", path: [path], message: `${label} : nombre entier attendu` });
  }
}

/** Shared by the measure form (strings) and the clinical service. */
export const measureInputSchema = z
  .object({
    type: z.enum(MEASURE_TYPES as [MeasureType, ...MeasureType[]], {
      message: "Choisissez une mesure",
    }),
    value: z.string(),
    value2: z.string().optional(),
    measuredAt: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const meta = MEASURE_META[data.type];
    checkRange(
      ctx,
      "value",
      toNumber(data.value),
      meta,
      meta.integer,
      meta.primaryLabel ?? meta.label,
    );
    if (meta.secondary) {
      checkRange(ctx, "value2", toNumber(data.value2), meta.secondary, true, meta.secondary.label);
    }
    if (data.measuredAt) {
      const date = new Date(data.measuredAt);
      if (Number.isNaN(date.getTime()) || date.getTime() > Date.now() + 5 * 60_000) {
        ctx.addIssue({ code: "custom", path: ["measuredAt"], message: "Date de mesure invalide" });
      }
    }
  })
  .transform((data) => ({
    type: data.type,
    value: toNumber(data.value)!,
    value2: MEASURE_META[data.type].secondary ? (toNumber(data.value2) ?? null) : null,
    measuredAt: data.measuredAt ? new Date(data.measuredAt) : new Date(),
  }));

export type MeasureFormValues = z.input<typeof measureInputSchema>;
export type MeasureInput = z.output<typeof measureInputSchema>;

export const noteInputSchema = z.object({
  content: z
    .string()
    .trim()
    .min(3, "La note est trop courte")
    .max(4000, "4 000 caractères maximum"),
  appointmentId: z.string().optional().nullable(),
});

export type NoteInput = z.infer<typeof noteInputSchema>;

/** Serialisable measure, as passed to client charts. */
export type MeasurePoint = {
  id: string;
  type: MeasureType;
  value: number;
  value2: number | null;
  unit: string;
  measuredAt: string;
  authorName: string;
};

export function formatMeasureValue(point: Pick<MeasurePoint, "type" | "value" | "value2">): string {
  const meta = MEASURE_META[point.type];
  const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
  if (point.type === "BLOOD_PRESSURE" && point.value2 !== null) {
    return `${number.format(point.value)}/${number.format(point.value2)} ${meta.unit}`;
  }
  return meta.unit.startsWith("/")
    ? `${number.format(point.value)}${meta.unit}`
    : `${number.format(point.value)} ${meta.unit}`;
}

export type MeasureTrend = {
  first: MeasurePoint;
  last: MeasurePoint;
  /** Change of the main value since the first point, rounded to 0.1. */
  diff: number;
  steady: boolean;
  /** Only fatigue, pain and activity have a clinical "better" direction; null otherwise or when steady. */
  verdict: "better" | "worse" | null;
};

/** Evolution of one measure type (points in chronological order); null under two points. */
export function measureTrend(type: MeasureType, points: MeasurePoint[]): MeasureTrend | null {
  if (points.length < 2) return null;
  const first = points[0];
  const last = points.at(-1)!;
  const meta = MEASURE_META[type];
  const diff = Math.round((last.value - first.value) * 10) / 10;
  const steady = Math.abs(diff) < (meta.integer ? 1 : 0.5);
  const judged = meta.lowerIsBetter !== undefined || type === "PHYSICAL_ACTIVITY";
  const better = meta.lowerIsBetter ? diff < 0 : diff > 0;
  return {
    first,
    last,
    diff,
    steady,
    verdict: steady || !judged ? null : better ? "better" : "worse",
  };
}

export const TREND_LABELS = { better: "en amélioration", worse: "à surveiller" } as const;
