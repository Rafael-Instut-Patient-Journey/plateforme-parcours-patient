import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

test.describe("documents et export recherche", () => {
  test.beforeAll(resetDemo);

  test("le secrétariat dépose un document que seule l'équipe de soin peut ouvrir", async ({
    browser,
  }) => {
    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");
    await desk.goto("/secretariat/patients/pat_001");
    await desk.getByRole("button", { name: "Déposer un document" }).click();
    const dialog = desk.getByRole("dialog");
    await dialog.getByLabel("Type de document").selectOption({ label: "Bilan biologique" });
    await dialog.getByLabel("Titre").fill("Bilan sanguin de contrôle");
    await dialog.getByLabel("Fichier").setInputFiles({
      name: "bilan.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n% bilan fictif\n%%EOF\n"),
    });
    await dialog.getByRole("button", { name: "Déposer", exact: true }).click();
    await expect(desk.getByText("Document déposé dans le dossier.")).toBeVisible();
    await expect(desk.getByText("Bilan sanguin de contrôle")).toBeVisible();
    // The desk files documents but cannot open them.
    await expect(desk.getByRole("link", { name: "Ouvrir Bilan sanguin de contrôle" })).toHaveCount(
      0,
    );
    await deskContext.close();

    const soignantContext = await browser.newContext();
    const soignant = await soignantContext.newPage();
    await loginAs(soignant, "Soignant");
    await soignant.goto("/soignant/patients/pat_001");
    await soignant.getByRole("tab", { name: /Documents/ }).click();
    await expect(soignant.getByText("Dossier initial reçu")).toBeVisible();
    const open = soignant.getByRole("link", { name: "Ouvrir Bilan sanguin de contrôle" });
    const href = await open.getAttribute("href");
    const response = await soignant.request.get(href!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("application/pdf");
    expect(response.headers()["x-content-type-options"]).toBe("nosniff");
    await soignantContext.close();
  });

  test("la coordination télécharge l'export anonymisé pour la recherche", async ({ page }) => {
    await loginAs(page, "Coordination");
    await page.getByRole("link", { name: "Recherche" }).click();
    await expect(page.getByRole("heading", { name: "Recherche" })).toBeVisible();
    await expect(page.getByText(/ont consenti à la recherche/)).toBeVisible();
    const downloading = page.waitForEvent("download");
    await page.getByRole("link", { name: "Télécharger l'export (CSV)" }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toMatch(/^export-recherche-\d{4}-\d{2}-\d{2}\.csv$/);
    const csv = await readFile((await download.path())!, "utf8");
    expect(csv).toContain('"pseudonyme";"tranche_age"');
    expect(csv).not.toContain("Durand");
    expect(csv).not.toContain("@");
  });

  test("le secrétariat n'a pas accès à l'export recherche", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    const response = await page.request.get("/api/research/export");
    expect(response.status()).toBe(403);
  });
});
