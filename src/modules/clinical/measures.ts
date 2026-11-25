import { z } from "zod";
import { DISCIPLINES } from "@/modules/auth/disciplines";
import type { Discipline, MeasureType } from "@/generated/prisma/enums";

export type ScoreTone = "ok" | "warn" | "alert";

/** Interpretation band of a normed score: values up to `upTo` (inclusive). */
export type ScoreBand = { upTo: number; label: string; tone: ScoreTone };

export type MeasureMeta = {
  label: string;
  /** Short label for tables and chips. */
  short?: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  integer: boolean;
  /** Clinical direction of an improvement; undefined when neither is better. */
  better?: "lower" | "higher";
  /** Second value (diastolic pressure). */
  secondary?: { label: string; min: number; max: number };
  primaryLabel?: string;
  /** Validated interpretation thresholds, ascending. */
  bands?: ScoreBand[];
  /** Name of the validated scale, shown as a hint. */
  reference?: string;
};

/** Measures of the follow-up (also shown to the patient). */
export const MEASURE_TYPES: MeasureType[] = [
  "WEIGHT",
  "BLOOD_PRESSURE",
  "HEART_RATE",
  "FATIGUE",
  "PAIN",
  "PHYSICAL_ACTIVITY",
];

/** Normed scores entered with a discipline report (clinicians only). */
export const SCORE_TYPES: MeasureType[] = [
  "ECOG",
  "HADS_ANXIETY",
  "HADS_DEPRESSION",
  "MNA_SF",
  "DN4",
  "PSS_10",
  "SIX_MINUTE_WALK",
  "GRIP_STRENGTH",
];

export const ALL_MEASURE_TYPES: MeasureType[] = [...MEASURE_TYPES, ...SCORE_TYPES];

export function isScoreType(type: MeasureType): boolean {
  return SCORE_TYPES.includes(type);
}

const RATING_BANDS: ScoreBand[] = [
  { upTo: 0, label: "absente", tone: "ok" },
  { upTo: 3, label: "légère", tone: "ok" },
  { upTo: 6, label: "modérée", tone: "warn" },
  { upTo: 10, label: "intense", tone: "alert" },
];

const HADS_BANDS: ScoreBand[] = [
  { upTo: 7, label: "absence de symptomatologie", tone: "ok" },
  { upTo: 10, label: "symptomatologie douteuse", tone: "warn" },
  { upTo: 21, label: "symptomatologie certaine", tone: "alert" },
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
    better: "lower",
    bands: RATING_BANDS,
    reference: "Échelle numérique de 0 à 10",
  },
  PAIN: {
    label: "Douleur",
    unit: "/10",
    min: 0,
    max: 10,
    step: 1,
    integer: true,
    better: "lower",
    bands: RATING_BANDS,
    reference: "Échelle numérique de 0 à 10",
  },
  PHYSICAL_ACTIVITY: {
    label: "Activité physique",
    unit: "min/sem.",
    min: 0,
    max: 2000,
    step: 5,
    integer: true,
    better: "higher",
  },
  ECOG: {
    label: "État général (OMS / ECOG)",
    short: "OMS",
    unit: "/4",
    min: 0,
    max: 4,
    step: 1,
    integer: true,
    better: "lower",
    bands: [
      { upTo: 0, label: "activité normale", tone: "ok" },
      { upTo: 1, label: "symptômes, activité légère possible", tone: "ok" },
      { upTo: 2, label: "alité moins de la moitié du temps", tone: "warn" },
      { upTo: 3, label: "alité plus de la moitié du temps", tone: "alert" },
      { upTo: 4, label: "alité en permanence", tone: "alert" },
    ],
    reference: "Indice de performance OMS / ECOG",
  },
  HADS_ANXIETY: {
    label: "HADS — anxiété",
    short: "HADS-A",
    unit: "/21",
    min: 0,
    max: 21,
    step: 1,
    integer: true,
    better: "lower",
    bands: HADS_BANDS,
    reference: "Hospital Anxiety and Depression Scale, sous-score anxiété",
  },
  HADS_DEPRESSION: {
    label: "HADS — dépression",
    short: "HADS-D",
    unit: "/21",
    min: 0,
    max: 21,
    step: 1,
    integer: true,
    better: "lower",
    bands: HADS_BANDS,
    reference: "Hospital Anxiety and Depression Scale, sous-score dépression",
  },
  MNA_SF: {
    label: "MNA-SF (état nutritionnel)",
    short: "MNA-SF",
    unit: "/14",
    min: 0,
    max: 14,
    step: 1,
    integer: true,
    better: "higher",
    bands: [
      { upTo: 7, label: "dénutrition", tone: "alert" },
      { upTo: 11, label: "risque de dénutrition", tone: "warn" },
      { upTo: 14, label: "état nutritionnel normal", tone: "ok" },
    ],
    reference: "Mini Nutritional Assessment, forme courte",
  },
  DN4: {
    label: "DN4 (douleur neuropathique)",
    short: "DN4",
    unit: "/10",
    min: 0,
    max: 10,
    step: 1,
    integer: true,
    better: "lower",
    bands: [
      { upTo: 3, label: "peu évocateur d'une douleur neuropathique", tone: "ok" },
      { upTo: 10, label: "douleur neuropathique probable", tone: "alert" },
    ],
    reference: "Questionnaire DN4 (seuil à 4)",
  },
  PSS_10: {
    label: "Stress perçu (PSS-10)",
    short: "PSS-10",
    unit: "/40",
    min: 0,
    max: 40,
    step: 1,
    integer: true,
    better: "lower",
    bands: [
      { upTo: 13, label: "stress faible", tone: "ok" },
      { upTo: 26, label: "stress modéré", tone: "warn" },
      { upTo: 40, label: "stress élevé", tone: "alert" },
    ],
    reference: "Perceived Stress Scale, 10 items",
  },
  SIX_MINUTE_WALK: {
    label: "Test de marche de 6 minutes",
    short: "TM6",
    unit: "m",
    min: 0,
    max: 1000,
    step: 1,
    integer: true,
    better: "higher",
    reference: "Distance parcourue (normes selon l'âge, le sexe et la taille)",
  },
  GRIP_STRENGTH: {
    label: "Force de préhension",
    short: "Préhension",
    unit: "kg",
    min: 0,
    max: 100,
    step: 0.5,
    integer: false,
    better: "higher",
    reference: "Dynamomètre, meilleure de trois mesures (normes selon l'âge et le sexe)",
  },
};

/** The scores proposed with a report, per discipline of its author. */
export const DISCIPLINE_SCORES: Record<Discipline, MeasureType[]> = {
  ONCOLOGIE: ["ECOG", "FATIGUE", "PAIN"],
  MEDECINE_GENERALE: ["ECOG", "FATIGUE", "PAIN"],
  NUTRITION: ["MNA_SF", "WEIGHT"],
  PSYCHOLOGIE: ["HADS_ANXIETY", "HADS_DEPRESSION"],
  ACTIVITE_PHYSIQUE: ["SIX_MINUTE_WALK", "GRIP_STRENGTH", "PHYSICAL_ACTIVITY"],
  DOULEUR: ["PAIN", "DN4"],
  SOPHROLOGIE: ["PSS_10", "FATIGUE"],
};

/** The interpretation band of a value, when the scale has validated thresholds. */
export function interpretScore(type: MeasureType, value: number): ScoreBand | null {
  const bands = MEASURE_META[type].bands;
  if (!bands) return null;
  return bands.find((band) => value <= band.upTo) ?? bands.at(-1)!;
}

const toNumber = (raw: string | undefined) =>
  raw === undefined || raw.trim() === "" ? undefined : Number(raw.trim().replace(",", "."));

function checkRange(
  ctx: z.RefinementCtx,
  field: string | string[],
  value: number | undefined,
  range: { min: number; max: number },
  integer: boolean,
  label: string,
) {
  const path = Array.isArray(field) ? field : [field];
  if (value === undefined || Number.isNaN(value)) {
    ctx.addIssue({ code: "custom", path, message: `${label} : valeur requise` });
  } else if (value < range.min || value > range.max) {
    ctx.addIssue({
      code: "custom",
      path,
      message: `${label} : entre ${range.min} et ${range.max}`,
    });
  } else if (integer && !Number.isInteger(value)) {
    ctx.addIssue({ code: "custom", path, message: `${label} : nombre entier attendu` });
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

/** Scores that can be attached to a report (single value, no diastolic). */
export const REPORT_SCORE_TYPES: MeasureType[] = ALL_MEASURE_TYPES.filter(
  (type) => !MEASURE_META[type].secondary,
);

/**
 * A discipline report and its scores, entered together (PLAN.md §14.3,
 * phase 11). Empty score fields are simply not recorded.
 */
export const reportInputSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(3, "Le compte rendu est trop court")
      .max(4000, "4 000 caractères maximum"),
    appointmentId: z.string().optional().nullable(),
    discipline: z.enum(DISCIPLINES).nullable().optional(),
    scores: z.record(z.string(), z.string().optional()).optional(),
  })
  .superRefine((data, ctx) => {
    for (const [type, raw] of Object.entries(data.scores ?? {})) {
      if (raw === undefined || raw.trim() === "") continue;
      if (!REPORT_SCORE_TYPES.includes(type as MeasureType)) {
        ctx.addIssue({ code: "custom", path: ["scores", type], message: "Score inconnu" });
        continue;
      }
      const meta = MEASURE_META[type as MeasureType];
      checkRange(ctx, ["scores", type], toNumber(raw), meta, meta.integer, meta.label);
    }
  })
  .transform((data) => ({
    content: data.content,
    appointmentId: data.appointmentId ?? null,
    discipline: data.discipline ?? null,
    scores: Object.entries(data.scores ?? {}).flatMap(([type, raw]) =>
      raw === undefined || raw.trim() === ""
        ? []
        : [{ type: type as MeasureType, value: toNumber(raw)! }],
    ),
  }));

export type ReportFormValues = z.input<typeof reportInputSchema>;
export type ReportInput = z.output<typeof reportInputSchema>;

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
  /** Null when steady, or when the measure has no clinical "better" direction. */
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
  const judged = meta.better !== undefined;
  const better = meta.better === "lower" ? diff < 0 : diff > 0;
  return {
    first,
    last,
    diff,
    steady,
    verdict: steady || !judged ? null : better ? "better" : "worse",
  };
}

export const TREND_LABELS = { better: "en amélioration", worse: "à surveiller" } as const;
