import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import { AccessDeniedError } from "@/modules/auth/errors";
import {
  getThread,
  listThreads,
  sendMessage,
  unreadMessageCount,
  viewThread,
} from "@/modules/messages/service";
import { listNotifications } from "@/modules/notifications/service";
import {
  addRctItem,
  getUpcomingMeeting,
  listPastMeetings,
  listRctCandidates,
  patientRctHistory,
  recordRctDecision,
  removeRctItem,
} from "@/modules/rct/service";
import {
  coordinatorGarnier,
  doctorBesson,
  doctorMorel,
  patientCamille,
  psychologistPetit,
  secretary,
} from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

const unreadOf = async (user: typeof doctorMorel, patientId: string) =>
  (await listThreads(user)).find((t) => t.patient.id === patientId)?.unread ?? 0;

describe("messaging between the patient and the care team", () => {
  it("shows the patient's new message to the care team and the coordination", async () => {
    const before = await unreadOf(doctorMorel, "pat_001");
    await sendMessage(patientCamille, { body: "Bonjour, une question sur mon traitement." });
    expect(await unreadOf(doctorMorel, "pat_001")).toBe(before + 1);
    expect(await unreadOf(coordinatorGarnier, "pat_001")).toBeGreaterThan(0);
    const threads = await listThreads(doctorMorel);
    expect(threads[0].patient.id).toBe("pat_001");
    expect(threads[0].last).toMatchObject({
      body: "Bonjour, une question sur mon traitement.",
      fromPatient: true,
    });
  });

  it("marks the thread read when opened, and audits the opening from the staff space", async () => {
    const messages = await viewThread(doctorMorel, "pat_001");
    expect(messages.at(-1)).toMatchObject({ fromPatient: true, mine: false });
    expect(await unreadOf(doctorMorel, "pat_001")).toBe(0);
    expect(
      await db.auditLog.count({
        where: { action: "MESSAGES_VIEW", userId: doctorMorel.id, entityId: "pat_001" },
      }),
    ).toBe(1);
  });

  it("notifies the patient of the team's answer", async () => {
    await getThread(patientCamille);
    expect(await unreadMessageCount(patientCamille)).toBe(0);
    await sendMessage(doctorMorel, { body: "Bonjour, nous en parlerons jeudi." }, "pat_001");
    expect(await unreadMessageCount(patientCamille)).toBe(1);
    const own = await getThread(patientCamille);
    expect(own.at(-1)).toMatchObject({ authorName: "Dr Claire Morel", fromPatient: false });
    expect(await unreadMessageCount(patientCamille)).toBe(0);
  });

  it("keeps a patient in their own thread, whatever id is passed", async () => {
    await sendMessage(patientCamille, { body: "Merci !" }, "pat_002");
    expect(await db.message.count({ where: { patientId: "pat_002", body: "Merci !" } })).toBe(0);
    expect(await db.message.count({ where: { patientId: "pat_001", body: "Merci !" } })).toBe(1);
  });

  it("is closed to soignants outside the care team and to the secretariat", async () => {
    const outsider = await db.patient.findFirstOrThrow({
      where: { careTeam: { none: { userId: doctorBesson.id } }, messages: { some: {} } },
      select: { id: true },
    });
    await expect(getThread(doctorBesson, outsider.id)).rejects.toThrow(NotFoundError);
    expect((await listThreads(doctorBesson)).some((t) => t.patient.id === outsider.id)).toBe(false);
    await expect(listThreads(secretary)).rejects.toThrow(AccessDeniedError);
    await expect(sendMessage(secretary, { body: "Bonjour" }, "pat_001")).rejects.toThrow(
      AccessDeniedError,
    );
  });

  it("refuses an empty message", async () => {
    await expect(sendMessage(patientCamille, { body: "   " })).rejects.toThrow();
  });
});

describe("weekly multidisciplinary meeting", () => {
  it("has past meetings with decisions and a next agenda in the demo data", async () => {
    const past = await listPastMeetings(coordinatorGarnier);
    expect(past.length).toBe(3);
    expect(past.every((m) => m.items.every((i) => i.decision))).toBe(true);
    const upcoming = await getUpcomingMeeting(coordinatorGarnier);
    expect(upcoming.date.getDay()).toBe(4);
    expect(upcoming.items.length).toBe(2);
  });

  it("only offers patients who consented to sharing", async () => {
    const candidates = await listRctCandidates(doctorMorel);
    const charters = await db.charter.findMany({
      where: { patientId: { in: candidates.map((c) => c.id) } },
      select: { sharingConsent: true },
    });
    expect(charters.length).toBe(candidates.length);
    expect(charters.every((c) => c.sharingConsent)).toBe(true);
  });

  it("refuses a patient without the sharing consent", async () => {
    const refusing = await db.patient.findFirstOrThrow({
      where: {
        archivedAt: null,
        charter: { sharingConsent: false },
        careTeam: { some: { userId: doctorMorel.id } },
      },
      select: { id: true },
    });
    await expect(
      addRctItem(doctorMorel, { patientId: refusing.id, reason: "Avis de l'équipe" }),
    ).rejects.toThrow(BusinessError);
  });

  it("puts a patient on the agenda once, then records the decision in the file", async () => {
    const upcoming = await getUpcomingMeeting(doctorMorel);
    const [candidate] = (await listRctCandidates(doctorMorel)).filter(
      (c) => !upcoming.items.some((i) => i.patient.id === c.id),
    );
    await addRctItem(doctorMorel, {
      patientId: candidate.id,
      reason: "Adapter le programme d'activité physique ?",
    });
    await expect(
      addRctItem(coordinatorGarnier, { patientId: candidate.id, reason: "Doublon" }),
    ).rejects.toThrow(ConflictError);

    const item = (await getUpcomingMeeting(psychologistPetit)).items.find(
      (i) => i.patient.id === candidate.id,
    )!;
    // Every participant sees the agenda; only the proposer or the coordination removes.
    expect(item.canRemove).toBe(false);
    await expect(removeRctItem(psychologistPetit, item.id)).rejects.toThrow(AccessDeniedError);

    await recordRctDecision(coordinatorGarnier, item.id, {
      decision: "Programme allégé pendant quatre semaines.",
    });
    await expect(removeRctItem(doctorMorel, item.id)).rejects.toThrow(ConflictError);
    const history = await patientRctHistory(doctorMorel, candidate.id);
    expect(history[0]).toMatchObject({ decision: "Programme allégé pendant quatre semaines." });
    expect(
      await db.auditLog.count({
        where: { action: { in: ["RCT_ITEM_ADD", "RCT_DECISION"] }, entityId: candidate.id },
      }),
    ).toBe(2);
  });

  it("is reserved to the care professionals", async () => {
    await expect(getUpcomingMeeting(secretary)).rejects.toThrow(AccessDeniedError);
    await expect(getUpcomingMeeting(patientCamille)).rejects.toThrow(AccessDeniedError);
  });
});

describe("notification bell", () => {
  it("counts what waits for each profile", async () => {
    const count = async () =>
      (await listNotifications(doctorMorel)).find((n) => n.key === "messages")?.count ?? 0;
    const before = await count();
    await sendMessage(patientCamille, { body: "Une dernière question." });
    expect(await count()).toBe(before + 1);
    const morel = await listNotifications(doctorMorel);
    expect(morel.find((n) => n.key === "messages")?.href).toBe("/soignant/messages");

    const desk = await listNotifications(secretary);
    expect(desk.map((n) => n.key)).not.toContain("messages");
    expect(desk.find((n) => n.key === "referrals")?.count).toBeGreaterThan(0);

    const patient = await listNotifications(patientCamille);
    expect(patient.every((n) => n.href.startsWith("/patient"))).toBe(true);
  });
});
