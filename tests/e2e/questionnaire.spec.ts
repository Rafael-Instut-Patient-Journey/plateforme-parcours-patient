import { expect, test, type Page } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

const COMMENT = "Équipe très attentive, merci.";

async function answerLikert(page: Page, label: string) {
  await page.getByText(label, { exact: true }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
}

test.describe("questionnaire : envoi, réponse du patient, consultation", () => {
  test.beforeAll(resetDemo);

  test("la réponse d'un patient est visible au secrétariat et à son médecin, pas aux autres", async ({
    browser,
  }) => {
    // 1. The secretariat sends the questionnaire from the patient file.
    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");
    await desk.goto("/secretariat/patients/pat_001");
    await desk.getByRole("button", { name: "Envoyer un questionnaire" }).click();
    await desk.getByRole("combobox", { name: "Questionnaire" }).click();
    await desk.getByRole("option", { name: "Satisfaction après consultation" }).click();
    await desk.getByRole("button", { name: "Envoyer", exact: true }).click();
    await expect(desk.getByText(/Questionnaire envoyé à 1 patient/)).toBeVisible();

    // 2. The patient answers, leaves half-way, and resumes from the draft.
    const patientContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const patient = await patientContext.newPage();
    await loginAs(patient, "Patient");
    await patient.getByRole("link", { name: /Satisfaction après consultation/ }).click();
    await expect(patient.getByText("Question 1 sur 6")).toBeVisible();

    await patient.getByRole("button", { name: "Suivant" }).click();
    await expect(patient.getByRole("alert").filter({ hasText: "Merci de répondre" })).toBeVisible();
    await answerLikert(patient, "Très satisfait");
    await answerLikert(patient, "Plutôt satisfait");
    await expect(patient.getByText("Brouillon enregistré")).toBeVisible();

    await patient.goto("/patient");
    await patient.getByRole("link", { name: /Satisfaction après consultation/ }).click();
    await expect(patient.getByText("Question 3 sur 6")).toBeVisible();
    await patient.getByRole("button", { name: "Précédent" }).click();
    await expect(patient.getByRole("radio", { name: /Plutôt satisfait/ })).toBeChecked();
    await patient.getByRole("button", { name: "Suivant" }).click();

    await answerLikert(patient, "Très satisfait");
    await answerLikert(patient, "Très satisfait");
    await patient
      .locator("label", { has: patient.getByRole("radio", { name: "9 sur 10" }) })
      .click();
    await patient.getByRole("button", { name: "Suivant" }).click();
    await patient.getByRole("textbox").fill(COMMENT);
    await patient.getByRole("button", { name: "Envoyer mes réponses" }).click();
    await expect(patient.getByRole("heading", { name: "Merci pour vos réponses" })).toBeVisible();

    await patient.goto("/patient/questionnaires");
    await expect(patient.getByText("À remplir (0)")).toBeVisible();

    // 3. The secretariat sees the response.
    await desk.goto("/secretariat/questionnaires/qst_satisfaction");
    await desk
      .getByRole("link", { name: /Camille Durand/ })
      .first()
      .click();
    await expect(desk.getByText(COMMENT)).toBeVisible();
    await expect(desk.getByText("9/10")).toBeVisible();

    // 4. Her doctor sees it from the patient file.
    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await loginAs(doctor, "Soignant");
    await doctor.goto("/soignant/patients/pat_001");
    await doctor.getByRole("tab", { name: "Questionnaires" }).click();
    await doctor.getByRole("link", { name: "Satisfaction après consultation" }).first().click();
    await expect(doctor.getByText(COMMENT)).toBeVisible();
    const responseUrl = doctor.url();

    // 5. Another doctor, who never saw this patient, gets a 404.
    const otherContext = await browser.newContext();
    const other = await otherContext.newPage();
    await other.goto("/login");
    await other.getByLabel("Adresse e-mail").fill("julien.besson@demo.test");
    await other.getByLabel("Mot de passe").fill("demo1234");
    await other.getByRole("button", { name: "Se connecter", exact: true }).click();
    await expect(other).toHaveURL(/\/soignant$/);
    expect((await other.goto(responseUrl))?.status()).toBe(404);

    for (const context of [deskContext, patientContext, doctorContext, otherContext]) {
      await context.close();
    }
  });

  test("le secrétariat crée, construit et publie un questionnaire", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    await page.goto("/secretariat/questionnaires");
    await page.getByRole("button", { name: "Nouveau questionnaire" }).click();
    await page.getByLabel("Titre").fill("Atelier nutrition");
    await page.getByRole("button", { name: "Créer le brouillon" }).click();
    await expect(page.getByRole("heading", { name: "Atelier nutrition" })).toBeVisible();

    await page.getByRole("button", { name: "Ajouter une question" }).click();
    await page.getByLabel("Intitulé").fill("L'atelier vous a-t-il été utile ?");
    await page.getByRole("button", { name: "Ajouter", exact: true }).click();
    await expect(page.getByText("L'atelier vous a-t-il été utile ?")).toBeVisible();

    await page.getByRole("button", { name: "Publier" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Publier" }).click();
    await expect(page.getByRole("button", { name: "Envoyer à des patients" })).toBeVisible();
  });
});
