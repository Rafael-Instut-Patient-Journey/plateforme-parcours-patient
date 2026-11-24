import { z } from "zod";

export const appointmentInputSchema = z.object({
  patientId: z.string().min(1, "Choisissez un patient"),
  doctorId: z.string().min(1, "Choisissez un soignant"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Heure invalide"),
  motive: z.string().trim().min(2, "Indiquez le motif").max(120, "120 caractères maximum"),
});

export type AppointmentInput = z.infer<typeof appointmentInputSchema>;
