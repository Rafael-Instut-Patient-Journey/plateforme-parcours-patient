import { z } from "zod";
import { DOCUMENT_KINDS } from "./labels";

export const documentMetaSchema = z.object({
  kind: z.enum(DOCUMENT_KINDS, { message: "Choisissez le type de document" }),
  title: z.string().trim().min(2, "Indiquez un titre").max(120, "120 caractères maximum"),
});
