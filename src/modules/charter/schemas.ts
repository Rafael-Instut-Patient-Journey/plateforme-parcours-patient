import { z } from "zod";

/** The patient charter signed during the day-hospital assessment (shared client/server). */
export const charterInputSchema = z.object({
  signedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date de signature invalide")
    .refine(
      (value) => value <= new Date().toISOString().slice(0, 10),
      "Date de signature invalide",
    ),
  researchConsent: z.boolean(),
  sharingConsent: z.boolean(),
  softwareConsent: z.boolean(),
});

export type CharterInput = z.infer<typeof charterInputSchema>;

export const CONSENT_LABELS = {
  researchConsent: "Évaluation des soins pour la recherche, de façon anonyme",
  sharingConsent: "Partage des comptes rendus entre soignants, notamment en concertation",
  softwareConsent: "Utilisation des logiciels de l'Institut",
} as const satisfies Record<keyof Omit<CharterInput, "signedAt">, string>;
