import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

test("l'adresse racine mène à la connexion, en français avec le bandeau de démonstration", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.getByText("Environnement de démonstration — données fictives")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Connexion");
});

test("un utilisateur connecté qui ouvre l'adresse racine arrive dans son espace", async ({
  page,
}) => {
  await loginAs(page, "Soignant");
  await page.goto("/");
  await expect(page).toHaveURL(/\/soignant$/);
});
