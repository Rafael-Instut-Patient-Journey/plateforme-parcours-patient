import { expect, test } from "@playwright/test";
import { loginAs, resetDemo } from "./helpers";

test.describe("absences, rappels et perdus de vue", () => {
  test.beforeAll(resetDemo);

  test("le soignant confirme une absence en un clic, le secrétariat rappelle le patient", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const soignantContext = await browser.newContext();
    const soignant = await soignantContext.newPage();
    await loginAs(soignant, "Soignant");

    // 1. One click after an absence: the patient goes to the recall list.
    const absences = soignant.locator("[data-slot=card]", { hasText: "Absences à confirmer" });
    await expect(absences).toBeVisible();
    const first = absences.getByRole("listitem").first();
    const name = (await first.getByRole("link").textContent())!.trim();
    await first.getByRole("button", { name: `Faire rappeler ${name}` }).click();
    await expect(soignant.getByText("Patient ajouté à la liste à rappeler.")).toBeVisible();
    await expect(absences.getByRole("link", { name })).toHaveCount(0);

    // 2. The desk logs an attempt, then closes the recall.
    const deskContext = await browser.newContext();
    const desk = await deskContext.newPage();
    await loginAs(desk, "Secrétariat / Admin");
    await desk.goto("/secretariat/rappels");
    const entry = desk.getByRole("listitem").filter({ hasText: name }).first();
    await expect(entry).toBeVisible();
    await entry.getByRole("button", { name: `Noter une tentative pour ${name}` }).click();
    const attempt = desk.getByRole("dialog");
    await attempt.getByLabel("SMS").check();
    await attempt.getByLabel("Message laissé").check();
    await attempt.getByRole("button", { name: "Enregistrer" }).click();
    await expect(desk.getByText("Tentative notée.")).toBeVisible();
    await expect(entry.getByText(/tentatives? sans réponse/)).toBeVisible();

    await entry.getByRole("button", { name: `Clore le rappel de ${name}` }).click();
    const close = desk.getByRole("dialog");
    await close.getByLabel("Issue").fill("Patient joint, rendez-vous reprogrammé.");
    await close.getByRole("button", { name: "Clore" }).click();
    await expect(desk.getByText("Rappel clos.")).toBeVisible();
    await expect(desk.getByRole("listitem").filter({ hasText: name })).toHaveCount(0);

    await soignantContext.close();
    await deskContext.close();
  });

  test("la coordination décide d'une alerte « perdu de vue »", async ({ page }) => {
    await loginAs(page, "Coordination");
    const alerts = page.locator("[data-slot=card]", { hasText: "Possibles perdus de vue" });
    await expect(alerts).toBeVisible();
    const items = alerts.getByRole("listitem");
    const count = await items.count();
    expect(count).toBeGreaterThanOrEqual(2);

    const kept = (await items.nth(0).getByRole("link").textContent())!.trim();
    await alerts.getByRole("button", { name: `Maintenir ${kept} dans le parcours` }).click();
    await expect(page.getByText("Le patient reste dans le parcours.")).toBeVisible();
    await expect(items).toHaveCount(count - 1);

    const lost = (await items.nth(0).getByRole("link").textContent())!.trim();
    expect(lost).not.toBe(kept);
    await alerts.getByRole("button", { name: `Déclarer ${lost} perdu de vue` }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Motif").fill("Plus de nouvelles malgré trois relances.");
    await dialog.getByRole("button", { name: "Clore le parcours" }).click();
    await expect(page.getByText("Parcours clos : patient perdu de vue.")).toBeVisible();
    await expect(items).toHaveCount(count - 2);
  });

  test("le planning de la semaine se filtre par discipline", async ({ page }) => {
    await loginAs(page, "Secrétariat / Admin");
    await page.goto("/secretariat/planning");
    await expect(page.getByRole("heading", { name: "Planning" })).toBeVisible();
    await expect(page.getByText(/Semaine du .* · \d+ rendez-vous/)).toBeVisible();
    await page.getByLabel("Discipline").selectOption({ label: "Nutrition" });
    await page.getByRole("button", { name: "Filtrer" }).click();
    await expect(page).toHaveURL(/discipline=NUTRITION/);
    await page.getByRole("link", { name: "Semaine suivante" }).click();
    await expect(page).toHaveURL(/semaine=/);
  });
});
