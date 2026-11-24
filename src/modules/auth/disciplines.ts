import type { Discipline } from "@/generated/prisma/enums";

export type { Discipline };

export const DISCIPLINE_LABELS: Record<Discipline, string> = {
  ONCOLOGIE: "Oncologie",
  MEDECINE_GENERALE: "Médecine générale",
  NUTRITION: "Nutrition",
  PSYCHOLOGIE: "Psychologie",
  ACTIVITE_PHYSIQUE: "Activité physique adaptée",
  DOULEUR: "Douleur",
  SOPHROLOGIE: "Sophrologie",
};

export const DISCIPLINES = Object.keys(DISCIPLINE_LABELS) as Discipline[];

/** "Psychologie · Psychologue clinicienne", or the discipline alone. */
export function practitionerTitle(p: {
  role: string;
  discipline: Discipline | null;
  specialty: string | null;
}): string {
  if (p.role === "COORDINATION") return "Coordinatrice de parcours";
  const discipline = p.discipline ? DISCIPLINE_LABELS[p.discipline] : null;
  return [discipline, p.specialty].filter(Boolean).join(" · ") || "Soignant";
}
