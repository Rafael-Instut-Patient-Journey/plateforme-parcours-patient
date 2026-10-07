import { z } from "zod";

const today = () => new Date().toISOString().slice(0, 10);

/** Shared by the patient form (client) and the service (server). */
export const patientInputSchema = z.object({
  firstName: z.string().trim().min(1, "Le prénom est requis").max(80, "80 caractères maximum"),
  lastName: z.string().trim().min(1, "Le nom est requis").max(80, "80 caractères maximum"),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date de naissance invalide")
    .refine((value) => value >= "1900-01-01" && value <= today(), "Date de naissance invalide"),
  phone: z
    .string()
    .trim()
    .regex(/^(\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/, "Numéro de téléphone invalide"),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide"),
  institute: z.enum(["RAFAEL", "HARTMANN"], { message: "Choisissez un institut" }),
  primaryDoctorId: z.string().optional().nullable(),
});

export type PatientInput = z.infer<typeof patientInputSchema>;

export const patientFiltersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  institute: z.enum(["RAFAEL", "HARTMANN"]).optional().catch(undefined),
  archived: z.boolean().optional().catch(false),
});

export type PatientFilters = z.infer<typeof patientFiltersSchema>;
