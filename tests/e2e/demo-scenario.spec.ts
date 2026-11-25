import { expect, test, type Page } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

/**
 * The live demo scenario of PLAN.md §10, end to end, with three windows open
 * side by side: secretariat, doctor and patient (mobile).
 */

const COMMENT = "Accueil chaleureux et explications très claires.";
const FAQ_QUESTION = "Puis-je venir accompagné à ma consultation ?";
const FAQ_ANSWER = "Oui, un proche peut vous accompagner. Prévenez simplement l'accueil.";

async function answerLikert(page: Page, label: string) {
  await page.getByText(label, { exact: true }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
}

test.describe("scénario de démonstration (PLAN.md §10)", () => {
  test.beforeAll(resetDemo);

  test("du check-in au tableau de bord, avec la FAQ, les droits et le journal d'audit", async ({
    browser,
  }) => {
    test.setTimeout(180_000);
    const deskContext = await browser.newContext();
    const doctorContext = await browser.newContext();
    const patientContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const desk = await deskContext.newPage();
    const doctor = await doctorContext.newPage();
    const patient = await patientContext.newPage();

    await loginAs(desk, "Secrétariat / Admin");
    await loginAs(doctor, "Soignant");
    await expect(doctor.getByText("Prochain : Camille Durand")).toHaveCount(0);

    // 1. Secretariat: the patient arrives.
    await test.step("1. le secrétariat enregistre l'arrivée", async () => {
      await desk.getByRole("button", { name: "Patient arrivé : Camille Durand" }).click();
      await expect(desk.getByText("Arrivée enregistrée")).toBeVisible();
      const waiting = desk.locator("section", { has: desk.getByText(/^En attente/) });
      await expect(waiting.getByRole("link", { name: "Camille Durand" })).toBeVisible();
    });

    // 2. Doctor: the waiting room updated by itself; call, measure and note.
    await test.step("2. le médecin appelle la patiente et complète sa fiche", async () => {
      await expect(doctor.getByText("Prochain : Camille Durand")).toBeVisible({
        timeout: 10_000,
      });
      await doctor.getByRole("button", { name: "Appeler le patient suivant" }).click();
      await expect(doctor).toHaveURL(/\/soignant\/patients\/pat_001$/);

      await doctor.getByRole("tab", { name: "Suivi" }).click();

      await doctor.getByLabel(/^Valeur/).fill("70,8");
      await doctor.getByRole("button", { name: "Enregistrer la mesure" }).click();
      await expect(doctor.getByText("Mesure enregistrée.")).toBeVisible();

      await doctor.getByRole("tab", { name: /Comptes rendus/ }).click();
      await doctor
        .getByLabel("Compte rendu", { exact: true })
        .fill("Fatigue en baisse, poursuite du traitement.");
      await doctor.getByRole("button", { name: "Enregistrer le compte rendu" }).click();
      await expect(doctor.getByText("Fatigue en baisse, poursuite du traitement.")).toBeVisible();

      await doctor.getByRole("button", { name: "Terminer la consultation" }).click();
      await expect(doctor.getByText("Consultation terminée.")).toBeVisible();
    });

    // 3. Doctor: sends the satisfaction questionnaire.
    await test.step("3. le médecin envoie le questionnaire de satisfaction", async () => {
      await doctor.getByRole("tab", { name: "Questionnaires" }).click();
      await doctor.getByRole("button", { name: "Envoyer un questionnaire" }).click();
      await doctor.getByRole("combobox", { name: "Questionnaire" }).click();
      await doctor.getByRole("option", { name: "Satisfaction après consultation" }).click();
      await doctor.getByRole("button", { name: "Envoyer", exact: true }).click();
      await expect(doctor.getByText(/Questionnaire envoyé à 1 patient/)).toBeVisible();
    });

    // Dashboard figures before the new response.
    await desk.goto("/secretariat/experience?periode=30j");
    const kpis = desk.getByRole("region", { name: "Indicateurs clés" });
    const before = Number((await kpis.getByText(/^\d+ réponses$/).textContent())!.split(" ")[0]);

    // 4. Patient (mobile): follow-up, then the questionnaire one question at a time.
    await test.step("4. la patiente consulte son suivi et répond", async () => {
      await loginAs(patient, "Patient");
      await patient.getByRole("link", { name: "Voir mon parcours" }).click();
      await expect(patient.getByRole("heading", { name: "Mon parcours", level: 1 })).toBeVisible();
      await expect(patient.getByRole("heading", { name: "Mon suivi" })).toBeVisible();
      await expect(patient.getByText("70,8 kg").first()).toBeVisible();

      await patient.goto("/patient");
      await patient.getByRole("link", { name: /Satisfaction après consultation/ }).click();
      await expect(patient.getByText("Question 1 sur 6")).toBeVisible();
      await answerLikert(patient, "Très satisfait");
      await answerLikert(patient, "Plutôt satisfait");
      await answerLikert(patient, "Très satisfait");
      await answerLikert(patient, "Très satisfait");
      await patient
        .locator("label", { has: patient.getByRole("radio", { name: "10 sur 10" }) })
        .click();
      await patient.getByRole("button", { name: "Suivant" }).click();
      await patient.getByRole("textbox").fill(COMMENT);
      await patient.getByRole("button", { name: "Envoyer mes réponses" }).click();
      await expect(patient.getByRole("heading", { name: "Merci pour vos réponses" })).toBeVisible();
    });

    // 5. Dashboard: the response and the comment show up.
    await test.step("5. le tableau de bord intègre la nouvelle réponse", async () => {
      await desk.reload();
      await expect(kpis.getByText(`${before + 1} réponses`, { exact: true })).toBeVisible();
      await expect(desk.getByText(`« ${COMMENT} »`)).toBeVisible();
    });

    // 6. FAQ: the admin adds a question, the patient sees it.
    await test.step("6. une question ajoutée à la FAQ est visible côté patient", async () => {
      await desk.goto("/secretariat/faq");
      await desk.getByRole("button", { name: "Ajouter une question dans « Rendez-vous »" }).click();
      const dialog = desk.getByRole("dialog");
      await dialog.getByRole("textbox", { name: "Question", exact: true }).fill(FAQ_QUESTION);
      await dialog.getByRole("textbox", { name: "Réponse", exact: true }).fill(FAQ_ANSWER);
      await dialog.getByRole("button", { name: "Ajouter", exact: true }).click();
      await expect(desk.getByText("Question ajoutée à la FAQ.")).toBeVisible();

      await patient.goto("/patient/faq");
      await patient.getByRole("searchbox", { name: "Rechercher dans la FAQ" }).fill("accompagné");
      await expect(patient.getByText(FAQ_ANSWER)).toBeVisible();
    });

    // 7. Rights: the patient forces a secretariat URL.
    await test.step("7. la patiente ne peut pas ouvrir une page du secrétariat", async () => {
      const denied = await patient.goto("/secretariat/patients/pat_001");
      expect(denied?.status()).toBe(403);
      await expect(patient.getByRole("heading", { name: "Accès refusé" })).toBeVisible();
    });

    // Traceability: the doctor's consultation of the file is in the audit log.
    await test.step("la consultation du dossier figure au journal d'audit", async () => {
      await desk.goto("/secretariat/journal?action=PATIENT_FILE_VIEW");
      const row = desk.getByRole("row", { name: /Dr Claire Morel.*Camille Durand/ });
      await expect(row.first()).toBeVisible();

      await desk.goto("/secretariat/patients/pat_001");
      const history = desk.locator("[data-slot=card]", { hasText: "Historique des accès" });
      await expect(history.getByText("Dr Claire Morel").first()).toBeVisible();
    });

    for (const context of [deskContext, doctorContext, patientContext]) await context.close();
  });
});
