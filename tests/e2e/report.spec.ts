import { expect, test } from "@playwright/test";
import { patientOutsideDoctorScope } from "./db";
import { loginAs, resetDemo } from "./helpers";

test.describe("médecin : rapport patient imprimable", () => {
  test.beforeAll(resetDemo);

  test("le médecin ouvre le rapport complet, l'imprime en PDF, et l'édition est tracée", async ({
    browser,
  }) => {
    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await loginAs(doctor, "Soignant");
    await doctor.goto("/soignant/patients/pat_001");
    // Let any prefetch happen: merely viewing the file must not count as a report.
    await doctor.waitForLoadState("networkidle");
    await doctor.getByRole("link", { name: "Rapport complet" }).click();

    await expect(doctor).toHaveURL(/\/soignant\/patients\/pat_001\/rapport$/);
    await expect(doctor).toHaveTitle(/^Rapport de suivi - DURAND Camille - \d{4}-\d{2}-\d{2}$/);
    const report = doctor.getByRole("article", { name: "Rapport de suivi de Camille Durand" });
    await expect(report.getByRole("heading", { name: "Rapport de suivi patient" })).toBeVisible();
    for (const section of [
      "Identité",
      "Synthèse",
      "Mesures de suivi",
      "Notes de consultation",
      "Rendez-vous",
      "Questionnaires",
    ]) {
      await expect(report.getByRole("heading", { name: section, level: 2 })).toBeVisible();
    }
    await expect(report.getByText("Édité le")).toContainText("par Dr Claire Morel");
    await expect(report.getByRole("img", { name: /^Poids : de / })).toBeVisible();

    const printButton = doctor.getByRole("button", { name: "Imprimer / Télécharger en PDF" });
    await expect(printButton).toBeVisible();

    // Printed version: only the report, without the app chrome.
    await doctor.emulateMedia({ media: "print" });
    await expect(printButton).toBeHidden();
    await expect(doctor.getByRole("navigation", { name: "Navigation principale" })).toBeHidden();
    await expect(
      doctor.getByText("Environnement de démonstration — données fictives"),
    ).toBeHidden();
    await expect(report).toBeVisible();
    const pdf = await doctor.pdf({ preferCSSPageSize: true, printBackground: true });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(20_000);

    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");
    await desk.goto("/secretariat/journal?action=PATIENT_REPORT");
    const rows = desk.getByRole("row", {
      name: /Dr Claire Morel.*Édition d'un rapport patient.*Camille Durand/,
    });
    await expect(rows).toHaveCount(1);

    await doctorContext.close();
    await deskContext.close();
  });

  test("le rapport reste réservé au médecin du patient", async ({ browser }) => {
    const outsider = await patientOutsideDoctorScope("usr_doc_morel");
    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await loginAs(doctor, "Soignant");
    // Same answer as an unknown id: no information leak.
    expect((await doctor.goto(`/soignant/patients/${outsider}/rapport`))?.status()).toBe(404);

    for (const role of ["Patient", "Secrétariat / Admin"] as const) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await loginAs(page, role);
      expect((await page.goto("/soignant/patients/pat_001/rapport"))?.status()).toBe(403);
      await context.close();
    }
    await doctorContext.close();
  });
});
