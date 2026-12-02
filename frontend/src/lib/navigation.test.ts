import { describe, expect, it } from "vitest";

import { mobileNavigationFor, NAV_BY_ROLE } from "./navigation";
import { paths } from "./paths";

describe("NAV_BY_ROLE", () => {
  it("keeps mobile destinations within five tabs and retains every role destination", () => {
    for (const role of ["patient", "professional", "coordinator", "secretary", "admin"] as const) {
      const { primary, overflow } = mobileNavigationFor(role);
      expect(primary.length + Number(overflow.length > 0)).toBeLessThanOrEqual(5);
      expect(new Set([...primary, ...overflow].map((item) => item.to))).toEqual(
        new Set(NAV_BY_ROLE[role].map((item) => item.to)),
      );
    }
  });

  it("shows the FAQ to patients only", () => {
    for (const [role, items] of Object.entries(NAV_BY_ROLE)) {
      const hasFaq = items.some((item) => item.to === paths.faq);
      expect(hasFaq, role).toBe(role === "patient");
    }
  });

  it("keeps the FAQ editor in the admin menu", () => {
    expect(NAV_BY_ROLE.admin.some((item) => item.to === paths.admin.faq)).toBe(true);
  });

  it("gives reception and care staff the task board", () => {
    for (const role of ["secretary", "professional", "coordinator"] as const) {
      expect(
        NAV_BY_ROLE[role].some((item) => item.to === paths.tasks),
        role,
      ).toBe(true);
    }
  });
});
