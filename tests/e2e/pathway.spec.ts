import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

test.describe("parcours : de la demande d'entrée au bilan initial", () => {
  test.beforeAll(resetDemo);

  test("le secrétariat enregistre et accepte une demande, planifie l'hôpital de jour ; la coordination fait le bilan initial", async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");

    // 1. A partner doctor's request is registered and accepted.
    await desk.goto("/secretariat/demandes");
    await desk.getByRole("button", { name: "Nouvelle demande" }).click();
    const form = desk.getByRole("dialog");
    await form.getByLabel("Médecin partenaire").check();
    await form.getByLabel("Adressé par").fill("Dr Anne Collin");
    await form.getByLabel("Structure").fill("Hôpital franco-britannique");
    await form.getByLabel("Prénom du patient").fill("Odile");
    await form.getByRole("textbox", { name: "Nom du patient", exact: true }).fill("Parcours");
    await form.getByLabel("Date de naissance").fill("1962-04-18");
    await form.getByLabel("Téléphone du patient").fill("06 39 98 55 01");
    await form.getByLabel("E-mail du patient").fill("odile.parcours@patient.example");
    await form.getByLabel("Institut Shaptal").check();
    await form.getByLabel("Fatigue").check();
    await form.getByRole("button", { name: "Enregistrer la demande" }).click();
    await expect(desk.getByText("Demande enregistrée.")).toBeVisible();

    const request = desk.getByRole("listitem").filter({ hasText: "Odile Parcours" });
    await request.getByRole("button", { name: "Accepter" }).click();
    const decision = desk.getByRole("dialog");
    await decision.getByRole("combobox", { name: "Coordinatrice référente" }).click();
    await desk.getByRole("option", { name: "Élise Garnier" }).click();
    await decision.getByRole("button", { name: "Accepter" }).click();
    await expect(desk.getByText(/Demande acceptée : le parcours est ouvert/)).toBeVisible();

    // 2. The day-hospital session is booked, then the patient is convoked.
    await desk.goto("/secretariat/hdj");
    const toSchedule = desk.getByRole("listitem").filter({ hasText: "Odile Parcours" }).first();
    await toSchedule
      .getByRole("combobox", { name: "Séance d'hôpital de jour pour Odile Parcours" })
      .click();
    await desk.getByRole("option").first().click();
    await toSchedule.getByRole("button", { name: "Réserver" }).click();
    await expect(desk.getByText("Séance réservée.")).toBeVisible();
    await desk.getByRole("button", { name: "Convoquer Odile Parcours" }).click();
    await expect(desk.getByText(/Convocation envoyée par e-mail et SMS/)).toBeVisible();

    // 3. The coordinator records the initial review at the day hospital.
    const coordinationContext = await browser.newContext();
    const coordination = await coordinationContext.newPage();
    await loginAs(coordination, "Coordination");
    await coordination.goto("/coordination/patients?q=Parcours");
    await coordination.getByRole("link", { name: "PARCOURS Odile" }).click();
    await expect(coordination.getByText("Hôpital de jour à planifier").first()).toBeVisible();
    await coordination.getByRole("button", { name: "Nouveau bilan" }).click();
    const review = coordination.getByRole("dialog");
    await expect(review.getByLabel("Bilan initial (hôpital de jour)")).toBeChecked();
    await review
      .getByLabel("Synthèse du bilan")
      .fill("Bilan d'entrée : fatigue importante, objectifs fixés avec la patiente.");
    await review
      .getByLabel("Nouveaux objectifs fixés avec le patient")
      .fill("Reprendre une activité physique régulière");
    await review.getByLabel("Nutrition").check();
    await review.getByRole("button", { name: "Enregistrer le bilan" }).click();
    await expect(
      coordination.getByText("Bilan enregistré. 2 questionnaires envoyés au patient."),
    ).toBeVisible();
    await expect(
      coordination.getByText("Reprendre une activité physique régulière").first(),
    ).toBeVisible();

    // 4. The secretariat now has the first nutrition appointment to book.
    await desk.goto("/secretariat/hdj");
    const firstAppointments = desk
      .locator("[data-slot=card]", { hasText: "Premiers rendez-vous à fixer" })
      .getByRole("listitem")
      .filter({ hasText: "Odile Parcours" });
    await expect(firstAppointments.getByText("Nutrition")).toBeVisible();

    await deskContext.close();
    await coordinationContext.close();
  });

  test("le secrétariat ne lit pas les questionnaires cliniques", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    await page.goto("/secretariat/questionnaires/qst_qualite_vie");
    await expect(page.getByText("Réponses réservées à l'équipe soignante")).toBeVisible();
  });
});
