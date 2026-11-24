import { z } from "zod";
import { DISCIPLINES } from "./disciplines";

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

export type LoginInput = z.infer<typeof loginSchema>;

/**
 * Account creation by the secretariat (shared by the form and the service).
 * A patient account is linked to an existing patient record and takes its name.
 */
export const userInputSchema = z
  .object({
    role: z.enum(["SOIGNANT", "COORDINATION", "SECRETARIAT", "PATIENT"], {
      message: "Choisissez un profil",
    }),
    discipline: z.enum(DISCIPLINES).nullable(),
    name: z.string().trim().max(80, "80 caractères maximum"),
    email: z.string().trim().toLowerCase().email("Adresse e-mail invalide"),
    specialty: z.string().trim().max(80, "80 caractères maximum"),
    patientId: z.string().nullable(),
    password: z.string().min(8, "8 caractères minimum").max(72, "72 caractères maximum"),
  })
  .superRefine((value, ctx) => {
    if (value.role === "PATIENT") {
      if (!value.patientId) {
        ctx.addIssue({
          code: "custom",
          path: ["patientId"],
          message: "Choisissez le dossier patient",
        });
      }
    } else if (value.name.length < 2) {
      ctx.addIssue({ code: "custom", path: ["name"], message: "Le nom est requis" });
    }
    if (value.role === "SOIGNANT" && !value.discipline) {
      ctx.addIssue({
        code: "custom",
        path: ["discipline"],
        message: "Choisissez la discipline du soignant",
      });
    }
  });

export type UserInput = z.infer<typeof userInputSchema>;
