import { z } from "zod";
import { INSTITUTES } from "@/lib/labels";
import { DISCIPLINES } from "@/modules/auth/disciplines";
import { REFERRAL_CHANNELS, REFERRAL_NEEDS } from "./labels";

const today = () => new Date().toISOString().slice(0, 10);
const PHONE = /^(\+33\s?|0)[1-9](?:[\s.-]?\d{2}){4}$/;
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide");

/** A request to enter the pathway (shared by the form and the service). */
export const referralInputSchema = z.object({
  channel: z.enum(REFERRAL_CHANNELS, { message: "Choisissez l'origine de la demande" }),
  referrerName: z.string().trim().min(2, "Indiquez qui adresse le patient").max(120),
  referrerOrganisation: z.string().trim().max(120),
  firstName: z.string().trim().min(1, "Le prénom est requis").max(80, "80 caractères maximum"),
  lastName: z.string().trim().min(1, "Le nom est requis").max(80, "80 caractères maximum"),
  birthDate: isoDate.refine(
    (value) => value >= "1900-01-01" && value <= today(),
    "Date de naissance invalide",
  ),
  phone: z.string().trim().regex(PHONE, "Numéro de téléphone invalide"),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide"),
  institute: z.enum(INSTITUTES, { message: "Choisissez un institut" }),
  needs: z.array(z.enum(REFERRAL_NEEDS)).min(1, "Indiquez au moins un besoin"),
  urgent: z.boolean(),
  comment: z.string().trim().max(2000, "2 000 caractères maximum"),
});

export type ReferralInput = z.infer<typeof referralInputSchema>;

export const referralDecisionSchema = z.discriminatedUnion("decision", [
  z.object({
    decision: z.literal("ACCEPT"),
    coordinatorId: z.string().min(1, "Choisissez la coordinatrice référente"),
    comment: z.string().trim().max(1000),
  }),
  z.object({ decision: z.literal("COMMISSION"), comment: z.string().trim().max(1000) }),
  z.object({
    decision: z.literal("REFUSE"),
    comment: z.string().trim().min(3, "Indiquez le motif du refus").max(1000),
  }),
]);

export type ReferralDecision = z.infer<typeof referralDecisionSchema>;

/** A day-hospital session, as an ISO date-time string of a configured slot. */
export const hdjScheduleSchema = z.object({
  hdjAt: z.string().datetime({ offset: true, message: "Séance invalide" }),
});

/** A coordination review (initial at the HDJ, follow-up, final). */
export const reviewInputSchema = z.object({
  kind: z.enum(["INITIAL", "SUIVI", "FINAL"]),
  date: isoDate.refine((value) => value <= today(), "La date du bilan ne peut pas être future"),
  summary: z.string().trim().min(10, "Résumez le bilan en quelques phrases").max(4000),
  patientFeedback: z.string().trim().max(2000),
  newObjectives: z.array(z.string().trim().min(3).max(200)).max(10),
  proposedCares: z.array(z.enum(DISCIPLINES)).max(DISCIPLINES.length),
  sendQuestionnaires: z.boolean(),
});

export type ReviewInput = z.infer<typeof reviewInputSchema>;

export const objectiveStatusSchema = z.enum(["EN_COURS", "ATTEINT", "ABANDONNE"]);
export const careStatusSchema = z.enum(["PROPOSE", "EN_COURS", "TERMINE", "ARRETE"]);

export const endPathwaySchema = z.object({
  status: z.enum(["TERMINE", "INTERROMPU"]),
  reason: z.string().trim().min(3, "Indiquez le motif").max(500),
});
