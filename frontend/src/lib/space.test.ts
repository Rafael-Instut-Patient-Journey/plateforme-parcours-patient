import { describe, expect, it } from "vitest";

import { spaceFor, spaceName } from "./space";

describe("spaceFor", () => {
  it("gives each group its own space, coordinators and admins sharing Cordi", () => {
    expect(spaceName("patient")).toBe("CordiMoi");
    expect(spaceName("professional")).toBe("CordiThéra");
    expect(spaceName("secretary")).toBe("CordiDesk");
    expect(spaceName("coordinator")).toBe("Cordi");
    expect(spaceFor("admin").key).toBe(spaceFor("coordinator").key);
  });
});
