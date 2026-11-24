import { z } from "zod";
import { INSTITUTES } from "@/lib/labels";

const today = () => new Date().toISOString().slice(0, 10);

/** French phone number: 06 12 34 56 78, 0612345678, +33 6 12 34 56 78. */
const PHONE = /^(\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/;

/** Shared by the patient form (client) and the service (server). */
export const patientInputSchema = z.object({
  firstName: z.string().trim().min(1, "Le prénom est requis").max(80, "80 caractères maximum"),
  lastName: z.string().trim().min(1, "Le nom est requis").max(80, "80 caractères maximum"),
  birthDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date de naissance invalide")
    .refine((value) => value >= "1900-01-01" && value <= today(), "Date de naissance invalide"),
  phone: z.string().trim().regex(PHONE, "Numéro de téléphone invalide"),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide"),
  institute: z.enum(INSTITUTES, { message: "Choisissez un institut" }),
  coordinatorId: z.string().optional().nullable(),
  emergencyContactName: z.string().trim().max(80, "80 caractères maximum").optional(),
  emergencyContactRelation: z.string().trim().max(40, "40 caractères maximum").optional(),
  emergencyContactPhone: z
    .string()
    .trim()
    .refine((value) => value === "" || PHONE.test(value), "Numéro de téléphone invalide")
    .optional(),
});

export type PatientInput = z.infer<typeof patientInputSchema>;

export const patientFiltersSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  institute: z.enum(INSTITUTES).optional().catch(undefined),
  archived: z.boolean().optional().catch(false),
  /** Only the patients of this referring coordinator. */
  coordinatorId: z.string().max(64).optional().catch(undefined),
});

export type PatientFilters = z.infer<typeof patientFiltersSchema>;
