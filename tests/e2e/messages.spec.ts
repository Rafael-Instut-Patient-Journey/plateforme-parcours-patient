import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

test.describe("messagerie, notifications et concertation", () => {
  test.beforeAll(resetDemo);

  test("un message du patient apparaît chez son équipe de soin sans recharger", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await loginAs(doctor, "Soignant");
    await doctor.goto("/soignant/messages");
    await expect(doctor.getByRole("heading", { name: "Messages" })).toBeVisible();

    const patientContext = await browser.newContext();
    const patient = await patientContext.newPage();
    await loginAs(patient, "Patient");
    await patient.goto("/patient/messages");
    await expect(patient.getByText(/pas adaptée aux urgences/)).toBeVisible();
    await patient
      .getByLabel("Votre message à l'équipe de soin")
      .fill("Bonjour, puis-je décaler ma séance de vendredi ?");
    await patient.getByRole("button", { name: "Envoyer" }).click();
    await expect(patient.getByText("Message envoyé.")).toBeVisible();

    // The inbox refreshes on its own: no reload on the soignant's side.
    const thread = doctor.getByRole("link", { name: /Conversation avec Camille Durand/ });
    await expect(thread).toContainText("Bonjour, puis-je décaler ma séance de vendredi ?", {
      timeout: 20_000,
    });
    await expect(thread).toContainText(/non lu/);

    await thread.click();
    await expect(doctor).toHaveURL(/\/soignant\/messages\/pat_001$/);
    await doctor
      .getByLabel("Votre réponse")
      .fill("Bonjour, c'est noté, le secrétariat vous rappelle.");
    await doctor.getByRole("button", { name: "Envoyer" }).click();
    await expect(doctor.getByText("Message envoyé.")).toBeVisible();

    // And the answer reaches the patient without reloading either.
    await expect(
      patient.getByRole("log", { name: "Conversation" }).getByText(/le secrétariat vous rappelle/),
    ).toBeVisible({ timeout: 15_000 });

    await doctorContext.close();
    await patientContext.close();
  });

  test("la cloche signale ce qui attend le soignant", async ({ page }) => {
    await loginAs(page, "Soignant");
    const bell = page.getByRole("button", { name: /^Notifications : \d+ éléments?/ }).first();
    await expect(bell).toBeVisible({ timeout: 10_000 });
    await bell.click();
    await expect(page.getByRole("menuitem", { name: /absences? à confirmer/ })).toBeVisible();
  });

  test("la concertation inscrit un patient et consigne la décision", async ({ page }) => {
    await loginAs(page, "Coordination");
    await page.getByRole("link", { name: "Concertation" }).first().click();
    await expect(
      page.getByRole("heading", { name: "Concertation transdisciplinaire" }),
    ).toBeVisible();
    await expect(page.getByText(/Prochaine réunion : Jeudi/)).toBeVisible();

    await page.getByRole("button", { name: "Inscrire un patient" }).click();
    const dialog = page.getByRole("dialog");
    const patients = dialog.getByLabel("Patient");
    const option = patients.locator("option").nth(1);
    const label = (await option.textContent())!.trim();
    await patients.selectOption({ index: 1 });
    await dialog
      .getByLabel("Question posée à l'équipe")
      .fill("Fatigue majeure : alléger le programme ?");
    await dialog.getByRole("button", { name: "Inscrire" }).click();
    await expect(page.getByText("Patient inscrit à l'ordre du jour.")).toBeVisible();

    const firstName = label.split(" ").at(-1)!;
    await page
      .getByRole("button", { name: new RegExp(`Saisir la décision pour ${firstName}`) })
      .click();
    const decision = page.getByRole("dialog");
    await decision.getByLabel("Décision").fill("Programme allégé pendant un mois.");
    await decision.getByRole("button", { name: "Enregistrer la décision" }).click();
    await expect(page.getByText("Décision enregistrée.")).toBeVisible();
    await expect(page.getByText("Programme allégé pendant un mois.")).toBeVisible();
  });
});
