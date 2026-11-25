import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { NotFoundError } from "@/lib/errors";
import { recordAudit } from "@/modules/audit/service";
import { assertCan } from "@/modules/auth/guards";
import type { CurrentUser } from "@/modules/auth/types";
import { faqCategorySchema, faqItemSchema } from "./schemas";

const itemSelect = {
  id: true,
  categoryId: true,
  question: true,
  answer: true,
  order: true,
  published: true,
  updatedAt: true,
} as const;

/** Published entries only, for patients and doctors (empty categories hidden). */
export async function listPublishedFaq(user: CurrentUser) {
  assertCan(user, "faq:read");
  const categories = await db.faqCategory.findMany({
    orderBy: { order: "asc" },
    select: {
      id: true,
      name: true,
      items: {
        where: { published: true },
        orderBy: { order: "asc" },
        select: { id: true, question: true, answer: true },
      },
    },
  });
  return categories.filter((category) => category.items.length > 0);
}

export type PublishedFaq = Awaited<ReturnType<typeof listPublishedFaq>>;

/** Everything, drafts included (administration). */
export async function listFaqForAdmin(user: CurrentUser) {
  assertCan(user, "faq:manage");
  return db.faqCategory.findMany({
    orderBy: { order: "asc" },
    select: {
      id: true,
      name: true,
      order: true,
      items: { orderBy: { order: "asc" }, select: itemSelect },
    },
  });
}

export type AdminFaq = Awaited<ReturnType<typeof listFaqForAdmin>>;

// ─── Categories ─────────────────────────────────────────────────────────────

export async function createCategory(user: CurrentUser, raw: unknown) {
  assertCan(user, "faq:manage");
  const input = faqCategorySchema.parse(raw);
  const last = await db.faqCategory.aggregate({ _max: { order: true } });
  return db.faqCategory.create({
    data: { name: input.name, order: (last._max.order ?? 0) + 1 },
    select: { id: true },
  });
}

export async function renameCategory(user: CurrentUser, id: string, raw: unknown) {
  assertCan(user, "faq:manage");
  const input = faqCategorySchema.parse(raw);
  const { count } = await db.faqCategory.updateMany({ where: { id }, data: { name: input.name } });
  if (count === 0) throw new NotFoundError("Catégorie introuvable");
}

/** Deletes the category and its entries (cascade). */
export async function deleteCategory(user: CurrentUser, id: string) {
  assertCan(user, "faq:manage");
  const { count } = await db.faqCategory.deleteMany({ where: { id } });
  if (count === 0) throw new NotFoundError("Catégorie introuvable");
}

export async function moveCategory(user: CurrentUser, id: string, direction: "up" | "down") {
  assertCan(user, "faq:manage");
  const categories = await db.faqCategory.findMany({
    orderBy: { order: "asc" },
    select: { id: true },
  });
  await reorder(
    categories.map((c) => c.id),
    id,
    direction,
    (categoryId, order) => db.faqCategory.update({ where: { id: categoryId }, data: { order } }),
  );
}

// ─── Items ──────────────────────────────────────────────────────────────────

export async function createItem(user: CurrentUser, raw: unknown) {
  assertCan(user, "faq:manage");
  const input = faqItemSchema.parse(raw);
  const last = await db.faqItem.aggregate({
    where: { categoryId: input.categoryId },
    _max: { order: true },
  });
  const created = await db.faqItem.create({
    data: { ...input, order: (last._max.order ?? 0) + 1 },
    select: { id: true },
  });
  await recordAudit(user, "FAQ_UPDATE", "Faq", created.id);
  return created;
}

export async function updateItem(user: CurrentUser, id: string, raw: unknown) {
  assertCan(user, "faq:manage");
  const input = faqItemSchema.parse(raw);
  const current = await db.faqItem.findUnique({ where: { id }, select: { categoryId: true } });
  if (!current) throw new NotFoundError("Question introuvable");
  // Moving to another category puts the entry at the end of it.
  const order =
    current.categoryId === input.categoryId
      ? undefined
      : ((
          await db.faqItem.aggregate({
            where: { categoryId: input.categoryId },
            _max: { order: true },
          })
        )._max.order ?? 0) + 1;
  await db.faqItem.update({ where: { id }, data: { ...input, ...(order ? { order } : {}) } });
  await recordAudit(user, "FAQ_UPDATE", "Faq", id);
}

export async function setItemPublished(user: CurrentUser, id: string, published: boolean) {
  assertCan(user, "faq:manage");
  const { count } = await db.faqItem.updateMany({ where: { id }, data: { published } });
  if (count === 0) throw new NotFoundError("Question introuvable");
  await recordAudit(user, "FAQ_UPDATE", "Faq", id);
}

export async function deleteItem(user: CurrentUser, id: string) {
  assertCan(user, "faq:manage");
  const { count } = await db.faqItem.deleteMany({ where: { id } });
  if (count === 0) throw new NotFoundError("Question introuvable");
  await recordAudit(user, "FAQ_UPDATE", "Faq", id);
}

export async function moveItem(user: CurrentUser, id: string, direction: "up" | "down") {
  assertCan(user, "faq:manage");
  const item = await db.faqItem.findUnique({ where: { id }, select: { categoryId: true } });
  if (!item) throw new NotFoundError("Question introuvable");
  const siblings = await db.faqItem.findMany({
    where: { categoryId: item.categoryId },
    orderBy: { order: "asc" },
    select: { id: true },
  });
  await reorder(
    siblings.map((s) => s.id),
    id,
    direction,
    (itemId, order) => db.faqItem.update({ where: { id: itemId }, data: { order } }),
  );
}

/** Swaps an element with its neighbour, then rewrites a contiguous 1..n order atomically. */
async function reorder(
  ids: string[],
  id: string,
  direction: "up" | "down",
  write: (id: string, order: number) => Prisma.PrismaPromise<unknown>,
) {
  const index = ids.indexOf(id);
  if (index === -1) throw new NotFoundError("Élément introuvable");
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= ids.length) return;
  [ids[index], ids[target]] = [ids[target], ids[index]];
  await db.$transaction(ids.map((elementId, position) => write(elementId, position + 1)));
}
