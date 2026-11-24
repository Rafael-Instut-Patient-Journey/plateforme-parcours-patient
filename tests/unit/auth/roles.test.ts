import { describe, expect, it } from "vitest";
import { areaForPath, canAccessArea, decideAccess } from "@/modules/auth/roles";

describe("areaForPath", () => {
  it.each([
    ["/patient", "patient"],
    ["/patient/questionnaires/abc", "patient"],
    ["/soignant/patients", "soignant"],
    ["/secretariat", "secretariat"],
    ["/", null],
    ["/login", null],
    ["/patients", null],
    ["/secretariat-old", null],
  ])("%s → %s", (path, area) => {
    expect(areaForPath(path)).toBe(area);
  });
});

describe("canAccessArea", () => {
  it("only lets each role into its own space", () => {
    expect(canAccessArea("PATIENT", "patient")).toBe(true);
    expect(canAccessArea("PATIENT", "soignant")).toBe(false);
    expect(canAccessArea("PATIENT", "secretariat")).toBe(false);
    expect(canAccessArea("SOIGNANT", "soignant")).toBe(true);
    expect(canAccessArea("SOIGNANT", "patient")).toBe(false);
    expect(canAccessArea("SOIGNANT", "secretariat")).toBe(false);
    expect(canAccessArea("SECRETARIAT", "secretariat")).toBe(true);
    expect(canAccessArea("SECRETARIAT", "patient")).toBe(false);
    expect(canAccessArea("SECRETARIAT", "soignant")).toBe(false);
  });
});

describe("decideAccess (proxy, RBAC layer 1)", () => {
  it("sends anonymous visitors of a protected space to the login page", () => {
    expect(decideAccess("/secretariat/patients", "?q=a", null)).toEqual({
      type: "redirect",
      to: "/login?callbackUrl=%2Fsecretariat%2Fpatients%3Fq%3Da",
    });
  });

  it("refuses a patient on a secretariat URL", () => {
    expect(decideAccess("/secretariat", "", "PATIENT")).toEqual({ type: "forbidden" });
  });

  it("refuses a doctor on a patient URL and a secretary on a doctor URL", () => {
    expect(decideAccess("/patient", "", "SOIGNANT")).toEqual({ type: "forbidden" });
    expect(decideAccess("/soignant/patients/x", "", "SECRETARIAT")).toEqual({ type: "forbidden" });
  });

  it("allows each role in its own space and public pages for everyone", () => {
    expect(decideAccess("/patient/faq", "", "PATIENT")).toEqual({ type: "allow" });
    expect(decideAccess("/", "", null)).toEqual({ type: "allow" });
    expect(decideAccess("/acces-refuse", "", "PATIENT")).toEqual({ type: "allow" });
  });

  it("sends signed-in users away from the login page to their space", () => {
    expect(decideAccess("/login", "", "SOIGNANT")).toEqual({ type: "redirect", to: "/soignant" });
    expect(decideAccess("/login", "", null)).toEqual({ type: "allow" });
  });
});
