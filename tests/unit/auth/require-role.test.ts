import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrentUser } from "@/modules/auth/types";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  findUserById: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`REDIRECT:${to}`);
  }),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/modules/auth/service", () => ({ findUserById: mocks.findUserById }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

const { requireRole } = await import("@/modules/auth/session");

const secretary: CurrentUser = {
  id: "usr_sec",
  name: "Secrétariat",
  email: "s@demo.test",
  role: "SECRETARIAT",
  patientId: null,
};

describe("requireRole (RBAC layer 2)", () => {
  beforeEach(() => vi.clearAllMocks());

  it("redirects anonymous users to the login page", async () => {
    mocks.auth.mockResolvedValue(null);
    await expect(requireRole("SECRETARIAT")).rejects.toThrow("REDIRECT:/login");
  });

  it("redirects a user whose role is not allowed to the access-denied page", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "usr_pat" } });
    mocks.findUserById.mockResolvedValue({ ...secretary, id: "usr_pat", role: "PATIENT" });
    await expect(requireRole("SECRETARIAT")).rejects.toThrow("REDIRECT:/acces-refuse");
  });

  it("treats a session whose account no longer exists as anonymous", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "deleted" } });
    mocks.findUserById.mockResolvedValue(null);
    await expect(requireRole("PATIENT")).rejects.toThrow("REDIRECT:/login");
  });

  it("returns the user when the role matches", async () => {
    mocks.auth.mockResolvedValue({ user: { id: secretary.id } });
    mocks.findUserById.mockResolvedValue(secretary);
    await expect(requireRole("SECRETARIAT", "SOIGNANT")).resolves.toEqual(secretary);
  });
});
