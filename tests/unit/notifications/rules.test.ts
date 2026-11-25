import { describe, expect, it } from "vitest";
import { buildNotifications } from "@/modules/notifications/rules";

describe("computed notifications", () => {
  it("lists only non-zero counters, in a fixed order, with French plurals", () => {
    const items = buildNotifications("COORDINATION", {
      rct: 2,
      messages: 1,
      reviews: 0,
      lost: 2,
      hdj: 1,
    });
    expect(items.map((i) => i.key)).toEqual(["lost", "messages", "hdj", "rct"]);
    expect(items.map((i) => i.label)).toEqual([
      "2 alertes « perdu de vue »",
      "1 message non lu",
      "1 hôpital de jour à planifier",
      "2 patients à l'ordre du jour de la concertation",
    ]);
  });

  it("leads to the screen of the user's own space", () => {
    const [messages, absences] = buildNotifications("SOIGNANT", { messages: 3, absences: 2 });
    expect(messages.href).toBe("/soignant/messages");
    expect(absences.href).toBe("/soignant");
    expect(absences.urgent).toBe(true);
    expect(buildNotifications("PATIENT", { questionnaires: 2 })[0]).toMatchObject({
      href: "/patient/questionnaires",
      label: "2 questionnaires à remplir",
    });
    expect(buildNotifications("SECRETARIAT", { hdj: 3 })[0].label).toBe(
      "3 hôpitaux de jour à planifier",
    );
  });

  it("is empty when nothing is waiting", () => {
    expect(buildNotifications("SECRETARIAT", {})).toEqual([]);
  });
});
