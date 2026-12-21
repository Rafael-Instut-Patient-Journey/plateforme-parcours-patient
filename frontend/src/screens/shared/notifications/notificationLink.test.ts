import { describe, expect, it } from "vitest";

import type { Notification } from "../../../api/notifications";
import { notificationLink } from "./notificationLink";

const about = (template: string) => ({ template, subject_id: "p1" }) as Notification;

describe("notificationLink", () => {
  it.each([
    ["message_received", "/pro/patients/p1#messages"],
    ["missed_appointment", "/pro/patients/p1#rendez-vous"],
    ["file_shared", "/pro/patients/p1"],
  ])("opens the patient's file on the part %s is about", (template, href) => {
    expect(notificationLink(about(template), "professional")).toBe(href);
  });

  it("leads a patient to their own messages", () => {
    expect(notificationLink(about("message_received"), "patient")).toBe("/patient/messages");
  });
});
