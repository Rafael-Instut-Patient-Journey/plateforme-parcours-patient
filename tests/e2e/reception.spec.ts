import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

test.describe("secrétariat : accueil et salle d'attente", () => {
  test.beforeAll(resetDemo);

  test("un check-in apparaît dans la salle d'attente d'une autre fenêtre sans recharger", async ({
    browser,
  }) => {
    const boardContext = await browser.newContext();
    const deskContext = await browser.newContext();
    const board = await boardContext.newPage();
    const desk = await deskContext.newPage();

    await loginAs(board, "Secrétariat / Admin");
    await board.goto("/secretariat/salle-attente");
    await expect(board.getByText("En attente (3)")).toBeVisible();
    await expect(board.getByRole("link", { name: "Camille Durand" })).toHaveCount(0);
    // Marker that would disappear if the page were reloaded.
    await board.evaluate(() => Object.assign(window, { __noReload: true }));

    await loginAs(desk, "Secrétariat / Admin");
    await desk.getByRole("button", { name: "Patient arrivé : Camille Durand" }).click();
    await expect(desk.getByText("Arrivée enregistrée")).toBeVisible();

    await expect(board.getByRole("link", { name: "Camille Durand" })).toBeVisible({
      timeout: 10_000,
    });
    await expect(board.getByText("En attente (4)")).toBeVisible();
    expect(await board.evaluate(() => "__noReload" in window)).toBe(true);

    await boardContext.close();
    await deskContext.close();
  });

  test("création d'un patient depuis le CRM", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    await page.goto("/secretariat/patients/nouveau");
    await page.getByLabel("Prénom").fill("Lina");
    await page.getByRole("textbox", { name: "Nom", exact: true }).fill("Testeur");
    await page.getByLabel("Date de naissance").fill("1985-06-15");
    await page.getByRole("textbox", { name: "Téléphone", exact: true }).fill("06 39 98 77 66");
    await page.getByLabel("Adresse e-mail").fill("lina.testeur@patient.example");
    await page.getByLabel("Institut Hartmann").check();
    await page.getByRole("button", { name: "Créer le patient" }).click();

    await expect(page).toHaveURL(/\/secretariat\/patients\/[a-z0-9]+$/);
    await expect(page.getByRole("heading", { name: "Lina Testeur" })).toBeVisible();
  });

  test("le formulaire patient signale les champs invalides", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    await page.goto("/secretariat/patients/nouveau");
    await page.getByRole("button", { name: "Créer le patient" }).click();
    await expect(page.getByText("Le prénom est requis")).toBeVisible();
    await expect(page.getByText("Choisissez un institut")).toBeVisible();
  });
});
