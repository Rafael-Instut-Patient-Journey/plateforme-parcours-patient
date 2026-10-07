import { expect, test } from "@playwright/test";

test("la page d'accueil est en français avec le bandeau de démonstration", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByText("Environnement de démonstration — données fictives")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Plateforme de parcours patient",
  );
});
