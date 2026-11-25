import { describe, expect, it } from "vitest";
import { unreadCounts } from "@/modules/messages/rules";

const at = (hour: number) => new Date(2026, 10, 20, hour);

describe("unread messages", () => {
  const messages = [
    { patientId: "p1", authorId: "patient-1", createdAt: at(9) },
    { patientId: "p1", authorId: "doc", createdAt: at(10) },
    { patientId: "p1", authorId: "patient-1", createdAt: at(12) },
    { patientId: "p2", authorId: "patient-2", createdAt: at(8) },
  ];

  it("counts the others' messages after the last visit of each thread", () => {
    const counts = unreadCounts(messages, new Map([["p1", at(10)]]), "doc");
    expect(counts.get("p1")).toBe(1);
    expect(counts.get("p2")).toBe(1); // never opened: everything is unread
  });

  it("never counts the reader's own messages", () => {
    const counts = unreadCounts(messages, new Map(), "patient-1");
    expect(counts.get("p1")).toBe(1);
  });

  it("treats a message sent exactly at the last visit as read", () => {
    const counts = unreadCounts(
      messages,
      new Map([
        ["p1", at(12)],
        ["p2", at(8)],
      ]),
      "doc",
    );
    expect(counts.size).toBe(0);
  });
});
