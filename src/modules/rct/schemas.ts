import { z } from "zod";

export const rctItemInputSchema = z.object({
  patientId: z.string().min(1, "Choisissez un patient"),
  reason: z
    .string()
    .trim()
    .min(3, "Indiquez la question posée à l'équipe")
    .max(500, "500 caractères maximum"),
});

export const rctDecisionSchema = z.object({
  decision: z.string().trim().min(3, "Indiquez la décision").max(1000, "1 000 caractères maximum"),
});
