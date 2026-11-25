import { expect, test, type Page } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

async function loginWith(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill("demo1234");
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
}

test.describe("coordination : équipe de soin et charte", () => {
  test.beforeAll(resetDemo);

  test("un soignant hors de l'équipe de soin n'accède pas au dossier", async ({ page }) => {
    await loginWith(page, "nadege.roux@demo.test");
    await expect(page).toHaveURL(/\/soignant$/);
    expect((await page.goto("/soignant/patients/pat_001"))?.status()).toBe(404);
  });

  test("la coordination complète l'équipe de soin et la charte ; le partage suit le consentement", async ({
    browser,
  }) => {
    const coordinationContext = await browser.newContext();
    const coordination = await coordinationContext.newPage();
    await loginAs(coordination, "Coordination");
    await expect(coordination.getByRole("heading", { name: /Mes bilans à prévoir/ })).toBeVisible();
    await coordination.goto("/coordination/patients?referente=1");
    await coordination.getByRole("link", { name: "DURAND Camille" }).first().click();
    await expect(coordination).toHaveURL(/\/coordination\/patients\/pat_001$/);

    const team = coordination.locator("[data-slot=card]", { hasText: "Équipe de soin" });
    await expect(team.getByText("Dr Claire Morel")).toBeVisible();
    await expect(team.getByText("Marion Petit")).toBeVisible();
    await team.getByRole("combobox", { name: "Soignant à ajouter" }).click();
    await coordination.getByRole("option", { name: /Nadège Roux/ }).click();
    await team.getByRole("button", { name: "Ajouter" }).click();
    await expect(coordination.getByText("Soignant ajouté à l'équipe de soin.")).toBeVisible();
    await expect(team.getByText("Nadège Roux")).toBeVisible();

    const charter = coordination.locator("[data-slot=card]", { hasText: "Charte patient" });
    await charter.getByRole("button", { name: "Modifier la charte" }).click();
    const dialog = coordination.getByRole("dialog");
    await dialog.getByLabel(/Partage des comptes rendus entre soignants/).click();
    await dialog.getByRole("button", { name: "Enregistrer" }).click();
    await expect(coordination.getByText("Charte enregistrée.")).toBeVisible();
    await expect(charter.getByText("(refusé)")).toBeVisible();

    // The newly added sophrologist now reaches the file.
    const sophrologyContext = await browser.newContext();
    const sophrologist = await sophrologyContext.newPage();
    await loginWith(sophrologist, "nadege.roux@demo.test");
    expect((await sophrologist.goto("/soignant/patients/pat_001"))?.status()).toBe(200);

    // Without the sharing consent, Dr Morel only sees her own reports.
    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await loginAs(doctor, "Soignant");
    await doctor.goto("/soignant/patients/pat_001");
    await doctor.getByRole("tab", { name: /Comptes rendus/ }).click();
    await expect(doctor.getByText(/n'a pas consenti au partage des comptes rendus/)).toBeVisible();
    const authors = doctor.getByRole("tabpanel").locator("ol > li p:first-child");
    expect(await authors.count()).toBeGreaterThan(0);
    for (const line of await authors.allTextContents()) expect(line).toContain("Dr Claire Morel");

    for (const context of [coordinationContext, sophrologyContext, doctorContext]) {
      await context.close();
    }
  });
});
