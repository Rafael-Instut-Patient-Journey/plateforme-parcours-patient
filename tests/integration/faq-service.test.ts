import { beforeAll, describe, expect, it } from "vitest";
import { AccessDeniedError } from "@/modules/auth/errors";
import {
  createCategory,
  createItem,
  deleteCategory,
  listFaqForAdmin,
  listPublishedFaq,
  moveCategory,
  moveItem,
  setItemPublished,
  updateItem,
} from "@/modules/faq/service";
import { doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

const questions = async () =>
  (await listPublishedFaq(patientCamille)).flatMap((c) => c.items.map((i) => i.question));

describe("FAQ", () => {
  it("shows patients and doctors the published entries only", async () => {
    const visible = await questions();
    expect(visible).toContain("Quels sont les horaires d'ouverture ?");
    expect(visible).not.toContain("Comment accéder à mon dossier médical ?");
    const admin = (await listFaqForAdmin(secretary)).flatMap((c) => c.items);
    expect(admin.some((i) => !i.published)).toBe(true);
    expect((await listPublishedFaq(doctorMorel)).length).toBeGreaterThan(0);
  });

  it("makes a new published entry visible to patients immediately", async () => {
    const { id } = await createItem(secretary, {
      categoryId: "faq_cat_2",
      question: "Puis-je me garer sur place ?",
      answer: "Un parking visiteurs est disponible devant l'institut.",
      published: true,
    });
    expect(await questions()).toContain("Puis-je me garer sur place ?");

    await setItemPublished(secretary, id, false);
    expect(await questions()).not.toContain("Puis-je me garer sur place ?");

    await updateItem(secretary, id, {
      categoryId: "faq_cat_1",
      question: "Puis-je me garer sur place ?",
      answer: "Oui, un parking visiteurs est disponible.",
      published: true,
    });
    const venir = (await listPublishedFaq(patientCamille)).find((c) => c.id === "faq_cat_1")!;
    expect(venir.items.at(-1)?.question).toBe("Puis-je me garer sur place ?");
  });

  it("reorders entries and categories", async () => {
    await moveItem(secretary, "faq_1_2", "up");
    const venir = (await listFaqForAdmin(secretary)).find((c) => c.id === "faq_cat_1")!;
    expect(venir.items[0].id).toBe("faq_1_2");
    expect(venir.items.map((i) => i.order)).toEqual(venir.items.map((_, index) => index + 1));

    await moveCategory(secretary, "faq_cat_4", "up");
    const order = (await listFaqForAdmin(secretary)).map((c) => c.id);
    expect(order.indexOf("faq_cat_4")).toBeLessThan(order.indexOf("faq_cat_3"));
  });

  it("hides empty categories from patients and deletes categories with their entries", async () => {
    const { id } = await createCategory(secretary, { name: "Vide" });
    expect((await listPublishedFaq(patientCamille)).some((c) => c.id === id)).toBe(false);
    await deleteCategory(secretary, "faq_cat_3");
    expect(await questions()).not.toContain("À quoi servent les mesures de suivi ?");
  });

  it("refuses FAQ management to doctors and patients", async () => {
    await expect(createCategory(doctorMorel, { name: "Interdit" })).rejects.toThrow(
      AccessDeniedError,
    );
    await expect(setItemPublished(patientCamille, "faq_1_1", false)).rejects.toThrow(
      AccessDeniedError,
    );
    await expect(listFaqForAdmin(patientCamille)).rejects.toThrow(AccessDeniedError);
  });
});
