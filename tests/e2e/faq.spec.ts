import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

test.describe("FAQ", () => {
  test.beforeAll(resetDemo);

  test("une entrée ajoutée côté admin est visible immédiatement côté patient", async ({
    browser,
  }) => {
    const adminContext = await browser.newContext();
    const admin = await adminContext.newPage();
    await loginAs(admin, "Secrétariat / Admin");
    await admin.goto("/secretariat/faq");
    await admin.getByRole("button", { name: "Ajouter une question dans « Rendez-vous »" }).click();
    const dialog = admin.getByRole("dialog");
    await dialog
      .getByRole("textbox", { name: "Question", exact: true })
      .fill("Puis-je annuler un rendez-vous en ligne ?");
    await dialog
      .getByRole("textbox", { name: "Réponse", exact: true })
      .fill("Pour le moment, merci d'appeler le secrétariat pour toute annulation.");
    await dialog.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(admin.getByText("Question ajoutée à la FAQ.")).toBeVisible();

    const patientContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const patient = await patientContext.newPage();
    await loginAs(patient, "Patient");
    await patient.getByRole("link", { name: "Questions fréquentes" }).click();
    await patient
      .getByRole("searchbox", { name: "Rechercher dans la FAQ" })
      .fill("annuler en ligne");
    await expect(patient.getByText("1 résultat")).toBeVisible();
    await expect(
      patient.getByText("Pour le moment, merci d'appeler le secrétariat pour toute annulation."),
    ).toBeVisible();

    // Unpublishing hides it again.
    await admin
      .getByRole("switch", { name: "Publier : Puis-je annuler un rendez-vous en ligne ?" })
      .click();
    await expect(admin.getByText("Question dépubliée.")).toBeVisible();
    await patient.reload();
    await patient
      .getByRole("searchbox", { name: "Rechercher dans la FAQ" })
      .fill("annuler en ligne");
    await expect(patient.getByText("0 résultat")).toBeVisible();

    await adminContext.close();
    await patientContext.close();
  });

  test("les brouillons ne sont pas visibles côté patient", async ({ page }) => {
    await loginAs(page, "Patient");
    await page.goto("/patient/faq");
    await expect(page.getByText("Quels sont les horaires d'ouverture ?")).toBeVisible();
    await expect(page.getByText("Comment accéder à mon dossier médical ?")).toHaveCount(0);
  });
});
