import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

/**
 * The V2 demo walkthrough (PLAN.md §14.3): the patient writes to the care
 * team, the soignant answers, writes a report with its scores and brings the
 * patient to the weekly meeting; the coordination records the decision and
 * follows the indicators; the secretariat finds every step in the audit log.
 */
test.describe("scénario de démonstration V2", () => {
  test.beforeAll(resetDemo);

  test("du message du patient à la décision de concertation", async ({ browser }) => {
    test.setTimeout(150_000);

    await test.step("1. la patiente écrit à son équipe de soin", async () => {
      const context = await browser.newContext();
      const patient = await context.newPage();
      await loginAs(patient, "Patient");
      await patient.getByRole("link", { name: "Messages" }).first().click();
      await patient
        .getByLabel("Votre message à l'équipe de soin")
        .fill("Bonjour, la fatigue est plus marquée cette semaine.");
      await patient.getByRole("button", { name: "Envoyer" }).click();
      await expect(patient.getByText("Message envoyé.")).toBeVisible();
      await context.close();
    });

    const doctorContext = await browser.newContext();
    const doctor = await doctorContext.newPage();
    await test.step("2. la soignante voit la notification et répond", async () => {
      await loginAs(doctor, "Soignant");
      await doctor
        .getByRole("button", { name: /^Notifications : \d+/ })
        .first()
        .click();
      await doctor.getByRole("menuitem", { name: /messages? non lus?/ }).click();
      await expect(doctor).toHaveURL(/\/soignant\/messages$/);
      await doctor.getByRole("link", { name: /Conversation avec Camille Durand/ }).click();
      await expect(doctor.getByText("la fatigue est plus marquée cette semaine")).toBeVisible();
      await doctor
        .getByLabel("Votre réponse")
        .fill("Bonjour, nous en parlons lors de votre consultation d'aujourd'hui.");
      await doctor.getByRole("button", { name: "Envoyer" }).click();
      await expect(doctor.getByText("Message envoyé.")).toBeVisible();
    });

    await test.step("3. compte rendu et scores saisis ensemble", async () => {
      await doctor.getByRole("link", { name: "Fiche patient" }).click();
      await expect(doctor).toHaveURL(/\/soignant\/patients\/pat_001$/);
      await doctor.getByRole("tab", { name: /Comptes rendus/ }).click();
      await doctor
        .getByLabel("Compte rendu", { exact: true })
        .fill("Fatigue en hausse, activité adaptée. Avis de l'équipe demandé.");
      await doctor.getByLabel(/^Fatigue \(sur 10\)/).fill("7");
      await doctor.getByLabel(/^État général \(OMS \/ ECOG\)/).fill("2");
      await doctor.getByRole("button", { name: "Enregistrer le compte rendu" }).click();
      await expect(doctor.getByText("Compte rendu enregistré.")).toBeVisible();
      const report = doctor.getByRole("listitem").filter({ hasText: "Avis de l'équipe demandé." });
      await expect(report.getByText("intense")).toBeVisible();
    });

    await test.step("4. inscription à la concertation de jeudi", async () => {
      await doctor.goto("/soignant/concertation");
      await doctor.getByRole("button", { name: "Inscrire un patient" }).click();
      const dialog = doctor.getByRole("dialog");
      await dialog.getByLabel("Patient").selectOption({ label: "DURAND Camille" });
      await dialog
        .getByLabel("Question posée à l'équipe")
        .fill("Fatigue majeure : alléger le programme de soins pendant un mois ?");
      await dialog.getByRole("button", { name: "Inscrire" }).click();
      await expect(doctor.getByText("Patient inscrit à l'ordre du jour.")).toBeVisible();
    });
    await doctorContext.close();

    const coordinationContext = await browser.newContext();
    const coordination = await coordinationContext.newPage();
    await test.step("5. la coordination consigne la décision", async () => {
      await loginAs(coordination, "Coordination");
      await coordination.goto("/coordination/concertation");
      await coordination
        .getByRole("button", { name: "Saisir la décision pour Camille Durand" })
        .click();
      const dialog = coordination.getByRole("dialog");
      await dialog
        .getByLabel("Décision")
        .fill("Programme allégé pendant quatre semaines, puis réévaluation.");
      await dialog.getByRole("button", { name: "Enregistrer la décision" }).click();
      await expect(coordination.getByText("Décision enregistrée.")).toBeVisible();

      await coordination.goto("/coordination/patients/pat_001");
      await expect(
        coordination.getByText("Programme allégé pendant quatre semaines, puis réévaluation."),
      ).toBeVisible();
    });

    await test.step("6. les indicateurs de pilotage", async () => {
      await coordination.goto("/coordination/pilotage");
      await expect(coordination.getByRole("heading", { name: "Pilotage" })).toBeVisible();
      await expect(coordination.getByText("Taux d'acceptation", { exact: true })).toBeVisible();
      await expect(coordination.getByText("Qualité de vie (0-100)", { exact: true })).toBeVisible();
    });
    await coordinationContext.close();

    await test.step("7. le secrétariat retrouve chaque étape au journal d'audit", async () => {
      const context = await browser.newContext();
      const desk = await context.newPage();
      await loginAs(desk, "Secrétariat / Admin");
      await desk.goto("/secretariat/pilotage");
      // Clinical outcomes are not shown to the secretariat.
      await expect(desk.getByText("Taux d'absence").first()).toBeVisible();
      await expect(desk.getByText("Qualité de vie (0-100)", { exact: true })).toHaveCount(0);
      await desk.goto("/secretariat/journal");
      for (const action of [
        "Décision de concertation",
        "Inscription en concertation",
        "Saisie d'un compte rendu",
        "Envoi d'un message",
      ]) {
        await expect(desk.getByRole("cell", { name: action }).first()).toBeVisible();
      }
      await context.close();
    });
  });
});
