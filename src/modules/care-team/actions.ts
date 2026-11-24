"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import { addCareTeamMember, removeCareTeamMember } from "./service";

const id = z.string().min(1).max(64);

export async function addCareTeamMemberAction(
  patientId: string,
  userId: string,
): Promise<ActionResult> {
  const user = await requireRole("COORDINATION");
  try {
    await addCareTeamMember(user, id.parse(patientId), id.parse(userId));
    refresh();
    return { ok: true, message: "Soignant ajouté à l'équipe de soin." };
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeCareTeamMemberAction(
  patientId: string,
  userId: string,
): Promise<ActionResult> {
  const user = await requireRole("COORDINATION");
  try {
    await removeCareTeamMember(user, id.parse(patientId), id.parse(userId));
    refresh();
    return { ok: true, message: "Soignant retiré de l'équipe de soin." };
  } catch (error) {
    return toActionError(error);
  }
}
