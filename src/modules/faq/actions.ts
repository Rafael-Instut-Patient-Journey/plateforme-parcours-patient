"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import type { CurrentUser } from "@/modules/auth/types";
import {
  createCategory,
  createItem,
  deleteCategory,
  deleteItem,
  moveCategory,
  moveItem,
  renameCategory,
  setItemPublished,
  updateItem,
} from "./service";

const id = z.string().min(1).max(64);
const direction = z.enum(["up", "down"]);

async function run(
  work: (user: CurrentUser) => Promise<unknown>,
  message?: string,
): Promise<ActionResult> {
  const user = await requireRole("SECRETARIAT");
  try {
    await work(user);
    refresh();
    return { ok: true, message };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Données invalides." };
    }
    return toActionError(error);
  }
}

export async function createCategoryAction(input: unknown) {
  return run((user) => createCategory(user, input), "Catégorie créée.");
}

export async function renameCategoryAction(categoryId: string, input: unknown) {
  return run((user) => renameCategory(user, id.parse(categoryId), input), "Catégorie renommée.");
}

export async function deleteCategoryAction(categoryId: string) {
  return run((user) => deleteCategory(user, id.parse(categoryId)), "Catégorie supprimée.");
}

export async function moveCategoryAction(categoryId: string, to: "up" | "down") {
  return run((user) => moveCategory(user, id.parse(categoryId), direction.parse(to)));
}

export async function createItemAction(input: unknown) {
  return run((user) => createItem(user, input), "Question ajoutée à la FAQ.");
}

export async function updateItemAction(itemId: string, input: unknown) {
  return run((user) => updateItem(user, id.parse(itemId), input), "Question modifiée.");
}

export async function setItemPublishedAction(itemId: string, published: boolean) {
  return run(
    (user) => setItemPublished(user, id.parse(itemId), z.boolean().parse(published)),
    published ? "Question publiée : visible par les patients." : "Question dépubliée.",
  );
}

export async function deleteItemAction(itemId: string) {
  return run((user) => deleteItem(user, id.parse(itemId)), "Question supprimée.");
}

export async function moveItemAction(itemId: string, to: "up" | "down") {
  return run((user) => moveItem(user, id.parse(itemId), direction.parse(to)));
}
