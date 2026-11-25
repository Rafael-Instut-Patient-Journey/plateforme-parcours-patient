import { createHmac } from "node:crypto";
import type { Discipline, Institute, MeasureType, PathwayStatus } from "@/generated/prisma/enums";
import { MEASURE_META } from "@/modules/clinical/measures";

const DAY = 86_400_000;

/** Measures and scores exported for research (first and last value of each). */
export const RESEARCH_MEASURES: MeasureType[] = [
  "FATIGUE",
  "PAIN",
  "PHYSICAL_ACTIVITY",
  "ECOG",
  "HADS_ANXIETY",
  "HADS_DEPRESSION",
  "MNA_SF",
  "DN4",
  "PSS_10",
  "SIX_MINUTE_WALK",
  "GRIP_STRENGTH",
];

/**
 * Stable pseudonym of a patient: an HMAC of the internal id with a secret key
 * kept by the Institute, so that two exports can be linked by the research
 * team without the key ever leaving the platform.
 */
export function pseudonym(patientId: string, key: string): string {
  const digest = createHmac("sha256", key).update(patientId).digest("hex");
  return `R-${digest.slice(0, 10).toUpperCase()}`;
}

/** Age in five-year bands ("55-59"), never the birth date. */
export function ageBand(birthDate: Date, now: Date): string {
  let age = now.getFullYear() - birthDate.getFullYear();
  const beforeBirthday =
    now.getMonth() < birthDate.getMonth() ||
    (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate());
  if (beforeBirthday) age -= 1;
  if (age >= 90) return "90+";
  if (age < 18) return "<18";
  const low = Math.floor(age / 5) * 5;
  return `${low}-${low + 4}`;
}

/** "2026-06": the month only, never the day. */
export function monthOf(date: Date | null): string | null {
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export type ResearchInput = {
  patient: { id: string; birthDate: Date; institute: Institute };
  pathway?: {
    status: PathwayStatus;
    startedAt: Date | null;
    endedAt: Date | null;
    objectivesTotal: number;
    objectivesAchieved: number;
    disciplines: Discipline[];
    reviews: number;
    qualityOfLife: { first: number | null; last: number | null };
    wellBeing: { first: number | null; last: number | null };
  };
  attendance: { done: number; noShow: number };
  measures: Map<MeasureType, { first: number; last: number }>;
};

const measureKey = (type: MeasureType) => type.toLowerCase();

export const RESEARCH_HEADER: string[] = [
  "pseudonyme",
  "tranche_age",
  "institut",
  "statut_parcours",
  "mois_debut_parcours",
  "duree_parcours_jours",
  "soins_proposes",
  "nb_bilans",
  "objectifs_atteints",
  "objectifs_total",
  "rdv_honores",
  "absences",
  "qualite_vie_initiale",
  "qualite_vie_derniere",
  "bien_etre_initial",
  "bien_etre_dernier",
  ...RESEARCH_MEASURES.flatMap((type) => [
    `${measureKey(type)}_initial`,
    `${measureKey(type)}_dernier`,
  ]),
];

/** Column legend, shown on the export page. */
export const RESEARCH_MEASURE_LEGEND = RESEARCH_MEASURES.map((type) => ({
  column: measureKey(type),
  label: MEASURE_META[type].label,
  unit: MEASURE_META[type].unit,
}));

/**
 * One anonymised row per consenting patient: no name, contact, birth date,
 * exact date or free text; ages in bands and dates as months.
 */
export function researchRow(input: ResearchInput, key: string, now: Date) {
  const { patient, pathway, attendance, measures } = input;
  const end = pathway?.endedAt ?? now;
  const duration =
    pathway?.startedAt && pathway.startedAt <= end
      ? Math.floor((end.getTime() - pathway.startedAt.getTime()) / DAY)
      : null;
  return [
    pseudonym(patient.id, key),
    ageBand(patient.birthDate, now),
    patient.institute,
    pathway?.status ?? null,
    monthOf(pathway?.startedAt ?? null),
    duration,
    pathway?.disciplines.join("|") ?? null,
    pathway?.reviews ?? 0,
    pathway?.objectivesAchieved ?? 0,
    pathway?.objectivesTotal ?? 0,
    attendance.done,
    attendance.noShow,
    pathway?.qualityOfLife.first ?? null,
    pathway?.qualityOfLife.last ?? null,
    pathway?.wellBeing.first ?? null,
    pathway?.wellBeing.last ?? null,
    ...RESEARCH_MEASURES.flatMap((type) => {
      const series = measures.get(type);
      return [series?.first ?? null, series?.last ?? null];
    }),
  ];
}
