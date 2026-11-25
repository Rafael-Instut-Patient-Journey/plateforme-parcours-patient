import { z } from "zod";

export const messageInputSchema = z.object({
  body: z.string().trim().min(1, "Écrivez votre message").max(2000, "2 000 caractères maximum"),
});
