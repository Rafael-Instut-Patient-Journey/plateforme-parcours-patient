"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { signOut } from "@/auth";
import { toActionError, type ActionResult } from "@/lib/errors";
import { createUser } from "./accounts";
import { requireRole } from "./session";

export async function logout() {
  await signOut({ redirectTo: "/login" });
}

export async function createUserAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const user = await requireRole("SECRETARIAT");
  try {
    const created = await createUser(user, input);
    refresh();
    return { ok: true, data: created, message: "Compte créé." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}
