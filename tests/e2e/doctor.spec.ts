import { expect, test } from "@playwright/test";
import { patientOutsideDoctorScope } from "./db";
import { loginAs, resetDemo } from "./helpers";

test.describe("médecin : appel et fiche patient", () => {
  test.beforeAll(resetDemo);

  test("appeler un patient côté médecin met à jour la salle d'attente du secrétariat", async ({
    browser,
  }) => {
    const deskContext = await browser.newContext();
    const doctorContext = await browser.newContext();
    const desk = await deskContext.newPage();
    const doctor = await doctorContext.newPage();

    // Secretariat: the demo patient arrives.
    await loginAs(desk, "Secrétariat / Admin");
    await desk.getByRole("button", { name: "Patient arrivé : Camille Durand" }).click();
    await expect(desk.getByText("Arrivée enregistrée")).toBeVisible();
    await desk.goto("/secretariat/salle-attente");
    const waitingSection = desk.locator("section", { has: desk.getByText(/^En attente/) });
    await expect(waitingSection.getByRole("link", { name: "Camille Durand" })).toBeVisible();

    // Doctor: the dashboard shows her and calls her, then lands on her file.
    await loginAs(doctor, "Soignant");
    await expect(doctor.getByText("Prochain : Camille Durand")).toBeVisible({ timeout: 10_000 });
    await doctor.getByRole("button", { name: "Appeler le patient suivant" }).click();
    await expect(doctor).toHaveURL(/\/soignant\/patients\/pat_001$/);
    await expect(doctor.getByText(/Consultation en cours depuis/)).toBeVisible();

    // Secretariat screen updates by itself.
    await expect(waitingSection.getByRole("link", { name: "Camille Durand" })).toHaveCount(0, {
      timeout: 10_000,
    });
    const consultSection = desk.locator("section", { has: desk.getByText(/^En consultation/) });
    await expect(consultSection.getByText("Camille Durand")).toBeVisible();

    // Doctor records a measure and a note.
    await doctor.getByRole("tab", { name: "Suivi" }).click();
    await doctor.getByLabel(/^Valeur/).fill("71,5");
    await doctor.getByRole("button", { name: "Enregistrer la mesure" }).click();
    await expect(doctor.getByText("Mesure enregistrée.")).toBeVisible();
    await expect(doctor.getByText("71,5 kg")).toBeVisible();

    await doctor.getByRole("tab", { name: /Comptes rendus/ }).click();
    await doctor
      .getByLabel("Compte rendu", { exact: true })
      .fill("Bonne évolution, poursuite du suivi.");
    // The report and its normed scores are entered together.
    await doctor.getByLabel(/^État général \(OMS \/ ECOG\)/).fill("1");
    await expect(
      doctor
        .getByRole("form", { name: "Nouveau compte rendu" })
        .getByText("symptômes, activité légère possible"),
    ).toBeVisible();
    await doctor.getByRole("button", { name: "Enregistrer le compte rendu" }).click();
    await expect(doctor.getByText("Compte rendu enregistré.")).toBeVisible();
    const report = doctor
      .getByRole("listitem")
      .filter({ hasText: "Bonne évolution, poursuite du suivi." });
    await expect(report.getByText("OMS", { exact: true })).toBeVisible();

    await doctor.getByRole("button", { name: "Terminer la consultation" }).click();
    await expect(doctor.getByText("Consultation terminée.")).toBeVisible();

    await deskContext.close();
    await doctorContext.close();
  });

  test("un médecin ne voit pas la fiche d'un patient qui n'est pas le sien", async ({ page }) => {
    const outsider = await patientOutsideDoctorScope("usr_doc_morel");
    await loginAs(page, "Soignant");
    // Out-of-scope and unknown ids get the same 404: no information leak.
    expect((await page.goto(`/soignant/patients/${outsider}`))?.status()).toBe(404);
    expect((await page.goto("/soignant/patients/inexistant"))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page introuvable" })).toBeVisible();
  });
});
