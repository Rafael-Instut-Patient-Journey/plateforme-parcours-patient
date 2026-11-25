import { execFileSync } from "node:child_process";
import { expect, type Page } from "@playwright/test";

export type DemoRole = "Patient" | "Soignant" | "Coordination" | "Secrétariat / Admin";

const HOME: Record<DemoRole, RegExp> = {
  Patient: /\/patient$/,
  Soignant: /\/soignant$/,
  Coordination: /\/coordination$/,
  "Secrétariat / Admin": /\/secretariat$/,
};

/** Signs in with one of the demo buttons of the login page. */
export async function loginAs(page: Page, role: DemoRole) {
  await page.goto("/login");
  await page.getByRole("button", { name: `Se connecter en tant que ${role}` }).click();
  await expect(page).toHaveURL(HOME[role]);
}

/**
 * Reloads the demo dataset (each spec that changes data starts from it). The
 * running app may still hold a lock for a moment (polling screens of the
 * previous spec), so a failed reset is tried once more.
 */
export function resetDemo() {
  const reset = () =>
    execFileSync("npm", ["run", "demo:reset"], {
      stdio: "ignore",
      shell: process.platform === "win32",
    });
  try {
    reset();
  } catch {
    reset();
  }
}
