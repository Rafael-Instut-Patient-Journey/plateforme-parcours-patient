import { describe, expect, it } from "vitest";
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from "@/modules/auth/demo-accounts";
import { findUserById, verifyCredentials } from "@/modules/auth/service";

describe("auth service", () => {
  it("authenticates each demo account with its role", async () => {
    for (const [role, account] of Object.entries(DEMO_ACCOUNTS)) {
      const user = await verifyCredentials(account.email, DEMO_PASSWORD);
      expect(user?.role).toBe(role);
    }
  });

  it("links the demo patient account to its patient record", async () => {
    const user = await verifyCredentials(DEMO_ACCOUNTS.PATIENT.email, DEMO_PASSWORD);
    expect(user?.patientId).toBe("pat_001");
  });

  it("rejects a wrong password and an unknown e-mail", async () => {
    expect(await verifyCredentials(DEMO_ACCOUNTS.SOIGNANT.email, "wrong")).toBeNull();
    expect(await verifyCredentials("nobody@demo.test", DEMO_PASSWORD)).toBeNull();
  });

  it("never exposes the password hash", async () => {
    const user = await verifyCredentials(DEMO_ACCOUNTS.SECRETARIAT.email, DEMO_PASSWORD);
    expect(user).not.toHaveProperty("passwordHash");
    const byId = await findUserById(user!.id);
    expect(byId).not.toHaveProperty("passwordHash");
  });
});
