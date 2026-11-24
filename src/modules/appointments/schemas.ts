import { z } from "zod";

export const appointmentInputSchema = z.object({
  patientId: z.string().min(1, "Choisissez un patient"),
  doctorId: z.string().min(1, "Choisissez un soignant"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide"),
  motive: z.string().trim().min(2, "Indiquez le motif").max(120, "120 caractères maximum"),
  mode: z.enum(["SUR_PLACE", "TELEPHONE"]).default("SUR_PLACE"),
});

/** Filters of the week planning (all optional). */
export const weekFiltersSchema = z.object({
  week: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .catch(undefined),
  doctorId: z.string().max(64).optional().catch(undefined),
  discipline: z
    .enum([
      "ONCOLOGIE",
      "MEDECINE_GENERALE",
      "NUTRITION",
      "PSYCHOLOGIE",
      "ACTIVITE_PHYSIQUE",
      "DOULEUR",
      "SOPHROLOGIE",
    ])
    .optional()
    .catch(undefined),
  q: z.string().trim().max(100).optional().catch(undefined),
});

export type AppointmentInput = z.input<typeof appointmentInputSchema>;
