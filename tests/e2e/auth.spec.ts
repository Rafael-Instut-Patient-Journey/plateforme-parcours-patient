import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

test.describe("authentification et droits", () => {
  test("un visiteur non connecté est renvoyé vers la connexion", async ({ page }) => {
    await page.goto("/secretariat");
    await expect(page).toHaveURL(/\/login\?callbackUrl=%2Fsecretariat/);
  });

  test("un mauvais mot de passe affiche une erreur", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Adresse e-mail").fill("medecin@demo.test");
    await page.getByLabel("Mot de passe").fill("incorrect");
    await page.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "incorrect" })).toBeVisible();
    await expect(page.getByLabel("Adresse e-mail")).toHaveValue("medecin@demo.test");
  });

  test("le secrétariat accède à son espace mais pas aux autres", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    const denied = await page.goto("/soignant");
    expect(denied?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
  });

  test("le médecin accède à son espace mais pas au secrétariat", async ({ page }) => {
    await loginAs(page, "Soignant");
    await expect(page.getByRole("heading", { name: "Tableau de bord" })).toBeVisible();
    const denied = await page.goto("/secretariat");
    expect(denied?.status()).toBe(403);
  });

  test("le patient ne peut pas ouvrir une URL du secrétariat", async ({ page }) => {
    await loginAs(page, "Patient");
    const denied = await page.goto("/secretariat/patients");
    expect(denied?.status()).toBe(403);
    await expect(page.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
    await page.getByRole("link", { name: "Revenir à mon espace" }).click();
    await expect(page).toHaveURL(/\/patient$/);
  });

  test("la déconnexion ramène à la page de connexion", async ({ page }) => {
    await loginAs(page, "Soignant");
    await page.getByRole("button", { name: "Se déconnecter" }).first().click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/soignant");
    await expect(page).toHaveURL(/\/login/);
  });
});
