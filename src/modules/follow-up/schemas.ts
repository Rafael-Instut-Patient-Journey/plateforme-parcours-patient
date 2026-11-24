import { z } from "zod";
import { RECALL_CHANNELS, RECALL_OUTCOMES, RECALL_REASONS } from "./labels";

export const recallInputSchema = z.object({
  patientId: z.string().min(1, "Choisissez un patient"),
  reason: z.enum(RECALL_REASONS, { message: "Choisissez un motif" }),
  note: z.string().trim().max(500, "500 caractères maximum"),
});

export type RecallInput = z.infer<typeof recallInputSchema>;

export const attemptInputSchema = z.object({
  channel: z.enum(RECALL_CHANNELS),
  outcome: z.enum(RECALL_OUTCOMES),
  note: z.string().trim().max(500, "500 caractères maximum"),
});

export type AttemptInput = z.infer<typeof attemptInputSchema>;

export const resolveRecallSchema = z.object({
  resolution: z.string().trim().min(3, "Indiquez l'issue du rappel").max(300),
});

export const absenceResolutionSchema = z.enum(["TOUJOURS_SUIVI", "A_RAPPELER"]);

export const lostDecisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("MAINTENIR") }),
  z.object({
    decision: z.literal("PERDU_DE_VUE"),
    reason: z.string().trim().min(3, "Indiquez le motif").max(300),
  }),
]);
