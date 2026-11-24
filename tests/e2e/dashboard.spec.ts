import { expect, test } from "@playwright/test";
import { sendToDemoPatient } from "./db";
import { loginAs, resetDemo } from "./helpers";

test.describe("tableau de bord d'expérience patient", () => {
  test.beforeAll(resetDemo);

  test("une nouvelle réponse change les chiffres au rafraîchissement", async ({ browser }) => {
    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");
    await desk.goto("/secretariat/experience?periode=30j");
    const kpis = desk.getByRole("region", { name: "Indicateurs clés" });
    const responses = kpis.getByText(/^\d+ réponses$/);
    const before = Number((await responses.textContent())!.split(" ")[0]);

    const assignmentId = await sendToDemoPatient("qst_satisfaction");
    const patientContext = await browser.newContext();
    const patient = await patientContext.newPage();
    await loginAs(patient, "Patient");
    await patient.goto(`/patient/questionnaires/${assignmentId}`);
    for (let i = 0; i < 4; i++) {
      await patient.getByText("Très satisfait", { exact: true }).click();
      await patient.getByRole("button", { name: "Suivant" }).click();
    }
    await patient
      .locator("label", { has: patient.getByRole("radio", { name: "10 sur 10" }) })
      .click();
    await patient.getByRole("button", { name: "Suivant" }).click();
    await patient.getByRole("textbox").fill("Parfait du début à la fin.");
    await patient.getByRole("button", { name: "Envoyer mes réponses" }).click();
    await expect(patient.getByRole("heading", { name: "Merci pour vos réponses" })).toBeVisible();

    await desk.reload();
    await expect(kpis.getByText(`${before + 1} réponses`, { exact: true })).toBeVisible();
    await expect(desk.getByText("« Parfait du début à la fin. »")).toBeVisible();

    await deskContext.close();
    await patientContext.close();
  });

  test("les filtres s'appliquent à tout le tableau de bord", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    await page.goto("/secretariat/experience");
    await page.getByRole("radio", { name: "Hartmann" }).click();
    await expect(page).toHaveURL(/institut=HARTMANN/);
    await expect(page.getByRole("radio", { name: "Hartmann" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await page.getByRole("radio", { name: "12 mois" }).click();
    await expect(page).toHaveURL(/periode=12m/);
  });

  test("le médecin ne voit que ses patients et aucun filtre médecin", async ({ page }) => {
    await loginAs(page, "Soignant");
    await expect(page.getByText("Satisfaction de mes patients")).toBeVisible();
    await page.goto("/soignant/experience?soignant=usr_doc_besson");
    await expect(page.getByRole("heading", { name: "Expérience de mes patients" })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Filtrer par soignant" })).toHaveCount(0);
  });

  test("le patient n'a pas accès au tableau de bord", async ({ page }) => {
    await loginAs(page, "Patient");
    expect((await page.goto("/secretariat/experience"))?.status()).toBe(403);
  });
});
