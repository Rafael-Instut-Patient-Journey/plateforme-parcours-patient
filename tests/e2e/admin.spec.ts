import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

test.describe("administration : comptes, journal d'audit et exports", () => {
  test.beforeAll(resetDemo);

  test("le secrétariat crée un compte médecin qui peut ensuite se connecter", async ({
    browser,
  }) => {
    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");
    await desk.getByRole("link", { name: "Utilisateurs" }).first().click();
    await expect(desk.getByRole("heading", { name: "Utilisateurs" })).toBeVisible();

    await desk.getByRole("button", { name: "Nouveau compte" }).click();
    const dialog = desk.getByRole("dialog");
    await dialog.getByRole("button", { name: "Créer le compte" }).click();
    await expect(dialog.getByText("Le nom est requis")).toBeVisible();

    await dialog.getByLabel("Nom complet").fill("Dr Inès Exemple");
    await dialog.getByRole("combobox", { name: "Discipline" }).click();
    await desk.getByRole("option", { name: "Oncologie" }).click();
    await dialog.getByLabel("Précision").fill("Radiothérapie");
    await dialog.getByLabel("Adresse e-mail de connexion").fill("ines.exemple@demo.test");
    await dialog.getByLabel("Mot de passe provisoire").fill("provisoire-2026");
    await dialog.getByRole("button", { name: "Créer le compte" }).click();
    await expect(desk.getByText("Compte créé.")).toBeVisible();
    await expect(desk.getByRole("cell", { name: "ines.exemple@demo.test" })).toBeVisible();

    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await doctor.goto("/login");
    await doctor.getByLabel("Adresse e-mail").fill("ines.exemple@demo.test");
    await doctor.getByLabel("Mot de passe").fill("provisoire-2026");
    await doctor.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(doctor).toHaveURL(/\/soignant$/);

    // Both the account creation and the new doctor's login are traced.
    await desk.goto("/secretariat/journal");
    await expect(
      desk.getByRole("row", { name: /Création d'un compte utilisateur.*Inès/ }),
    ).toBeVisible();
    await expect(desk.getByRole("row", { name: /Dr Inès Exemple.*Connexion/ })).toBeVisible();

    await deskContext.close();
    await doctorContext.close();
  });

  test("les exports CSV sont réservés au secrétariat", async ({ browser }) => {
    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");
    const audit = await desk.request.get("/api/audit/export");
    expect(audit.status()).toBe(200);
    expect(audit.headers()["content-type"]).toContain("text/csv");
    expect(await audit.text()).toMatch(/^﻿"Date";"Utilisateur";"Profil";"Action"/);

    const patients = await desk.request.get("/api/patients/export?institut=RAFAEL");
    expect(patients.status()).toBe(200);
    const lines = (await patients.text()).trimEnd().split("\r\n");
    expect(lines[0]).toContain('"Nom";"Prénom"');
    expect(lines.slice(1).every((line) => line.includes('"Institut Rafaël"'))).toBe(true);

    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await loginAs(doctor, "Soignant");
    expect((await doctor.request.get("/api/audit/export")).status()).toBe(403);
    expect((await doctor.request.get("/api/patients/export")).status()).toBe(403);
    expect((await doctor.goto("/secretariat/journal"))?.status()).toBe(403);

    const anonymous = await browser.newContext();
    expect((await anonymous.request.get("/api/audit/export")).status()).toBe(401);

    for (const context of [deskContext, doctorContext, anonymous]) await context.close();
  });
});
