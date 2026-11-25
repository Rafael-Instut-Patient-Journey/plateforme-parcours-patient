import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { BusinessError, NotFoundError } from "@/lib/errors";
import { AccessDeniedError } from "@/modules/auth/errors";
import { addNote, listMeasures, listNotes } from "@/modules/clinical/service";
import { SCORE_TYPES } from "@/modules/clinical/measures";
import { listDocuments, openDocument, uploadDocument } from "@/modules/documents/service";
import { researchExport } from "@/modules/research/service";
import { toCsv } from "@/lib/csv";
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

const pdf = (text: string) => new TextEncoder().encode(`%PDF-1.4\n${text}\n%%EOF\n`);

/** A patient of both care teams, with or without the sharing consent. */
async function sharedPatient(sharingConsent: boolean) {
  const patient = await db.patient.findFirstOrThrow({
    where: {
      archivedAt: null,
      charter: { sharingConsent },
      AND: [
        { careTeam: { some: { userId: doctorMorel.id } } },
        { careTeam: { some: { userId: psychologistPetit.id } } },
      ],
    },
    select: { id: true },
  });
  return patient.id;
}

describe("discipline reports and their normed scores", () => {
  it("saves a report and its scores together, with the author's discipline", async () => {
    const patientId = await sharedPatient(true);
    const { id } = await addNote(psychologistPetit, patientId, {
      content: "Entretien de suivi : anxiété en baisse.",
      scores: { HADS_ANXIETY: "9", HADS_DEPRESSION: "6", PSS_10: "" },
    });
    const note = (await listNotes(coordinatorGarnier, patientId)).find((n) => n.id === id)!;
    expect(note.discipline).toBe("PSYCHOLOGIE");
    expect(note.scores.map((s) => [s.type, s.value])).toEqual([
      ["HADS_ANXIETY", 9],
      ["HADS_DEPRESSION", 6],
    ]);
    const measures = await listMeasures(coordinatorGarnier, patientId);
    expect(measures.filter((m) => m.type === "HADS_ANXIETY").at(-1)?.value).toBe(9);
  });

  it("records nothing when a score is out of range", async () => {
    const patientId = await sharedPatient(true);
    const before = await db.consultationNote.count({ where: { patientId } });
    await expect(
      addNote(psychologistPetit, patientId, {
        content: "Compte rendu avec un score impossible.",
        scores: { HADS_ANXIETY: "25" },
      }),
    ).rejects.toThrow();
    expect(await db.consultationNote.count({ where: { patientId } })).toBe(before);
  });

  it("hides a colleague's report and its scores without the sharing consent", async () => {
    const patientId = await sharedPatient(false);
    const { id } = await addNote(psychologistPetit, patientId, {
      content: "Entretien psychologique confidentiel.",
      scores: { HADS_DEPRESSION: "12" },
    });
    const morelNotes = await listNotes(doctorMorel, patientId);
    expect(morelNotes.some((n) => n.id === id)).toBe(false);
    const morelMeasures = await listMeasures(doctorMorel, patientId);
    expect(morelMeasures.some((m) => m.type === "HADS_DEPRESSION")).toBe(false);
    // Measures not linked to a report stay visible to the care team.
    expect(morelMeasures.length).toBeGreaterThan(0);
    // The coordination and the author see it.
    expect((await listNotes(coordinatorGarnier, patientId)).some((n) => n.id === id)).toBe(true);
    expect((await listNotes(psychologistPetit, patientId)).some((n) => n.id === id)).toBe(true);
  });

  it("shows the patient the follow-up measures, not the normed scores", async () => {
    await addNote(doctorMorel, "pat_001", {
      content: "État général satisfaisant.",
      scores: { ECOG: "1" },
    });
    const own = await listMeasures(patientCamille, "pat_001");
    expect(own.length).toBeGreaterThan(0);
    expect(own.some((m) => SCORE_TYPES.includes(m.type))).toBe(false);
  });

  it("stays out of reach of the secretariat", async () => {
    await expect(listNotes(secretary, "pat_001")).rejects.toThrow(AccessDeniedError);
    await expect(
      addNote(secretary, "pat_001", { content: "Tentative", scores: {} }),
    ).rejects.toThrow(AccessDeniedError);
  });
});

describe("documents of the patient record", () => {
  it("lets the desk file a document it cannot open", async () => {
    const { id } = await uploadDocument(secretary, "pat_001", {
      kind: "BILAN_BIOLOGIQUE",
      title: "Bilan sanguin de novembre",
      fileName: "../scan bilan.PDF",
      bytes: pdf("Bilan fictif"),
    });
    const desk = await listDocuments(secretary, "pat_001");
    expect(desk.canOpen).toBe(false);
    const filed = desk.documents.find((d) => d.id === id)!;
    expect(filed).toMatchObject({ fileName: "scan bilan.pdf", mimeType: "application/pdf" });
    await expect(openDocument(secretary, id)).rejects.toThrow(AccessDeniedError);
    expect(
      await db.auditLog.count({
        where: { action: "DOCUMENT_UPLOAD", entityType: "Patient", entityId: "pat_001" },
      }),
    ).toBe(1);
  });

  it("opens it for the care team, with a trace in the access history", async () => {
    const document = (await listDocuments(doctorMorel, "pat_001")).documents.find(
      (d) => d.title === "Bilan sanguin de novembre",
    )!;
    const opened = await openDocument(doctorMorel, document.id);
    expect(new TextDecoder().decode(opened.data)).toContain("Bilan fictif");
    expect(
      await db.auditLog.count({
        where: {
          action: "DOCUMENT_VIEW",
          userId: doctorMorel.id,
          entityType: "Patient",
          entityId: "pat_001",
        },
      }),
    ).toBe(1);
  });

  it("answers « introuvable » to a soignant outside the care team", async () => {
    const outsider = await db.patientDocument.findFirstOrThrow({
      where: { patient: { careTeam: { none: { userId: doctorBesson.id } } } },
      select: { id: true, patientId: true },
    });
    await expect(openDocument(doctorBesson, outsider.id)).rejects.toThrow(NotFoundError);
    await expect(listDocuments(doctorBesson, outsider.patientId)).rejects.toThrow(
      "Patient introuvable",
    );
    await expect(openDocument(patientCamille, outsider.id)).rejects.toThrow(AccessDeniedError);
  });

  it("refuses disguised, empty and oversized files", async () => {
    const upload = (bytes: Uint8Array, fileName = "bilan.pdf") =>
      uploadDocument(coordinatorGarnier, "pat_001", {
        kind: "AUTRE",
        title: "Pièce jointe",
        fileName,
        bytes,
      });
    await expect(upload(new TextEncoder().encode("<html><script>"))).rejects.toThrow(
      "Seuls les fichiers PDF, PNG et JPEG sont acceptés.",
    );
    await expect(upload(new Uint8Array())).rejects.toThrow(BusinessError);
    const big = new Uint8Array(5 * 1024 * 1024 + 1);
    big.set(pdf(""));
    await expect(upload(big)).rejects.toThrow("Le fichier dépasse 5 Mo.");
  });

  it("flags the awaited initial files in the demo data", async () => {
    const pending = await db.pathway.findMany({
      where: {
        status: "HDJ_A_PLANIFIER",
        patient: { documents: { none: { kind: "DOSSIER_INITIAL" } } },
      },
    });
    expect(pending.length).toBe(2);
  });
});

describe("anonymised research export", () => {
  it("contains only the consenting patients, without identity", async () => {
    const { header, rows } = await researchExport(coordinatorGarnier);
    const consenting = await db.charter.count({ where: { researchConsent: true } });
    const refusing = await db.charter.count({ where: { researchConsent: false } });
    expect(refusing).toBeGreaterThan(0);
    expect(rows).toHaveLength(consenting);

    const csv = toCsv(header, rows);
    const patients = await db.patient.findMany({
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    });
    for (const p of patients) {
      for (const value of [p.id, p.lastName, p.email, p.phone]) expect(csv).not.toContain(value);
    }
    expect(csv).not.toMatch(/\d{4}-\d{2}-\d{2}/); // no exact dates
    expect(new Set(rows.map((r) => r[0])).size).toBe(rows.length);
  });

  it("gives the same pseudonyms from one export to the next", async () => {
    const first = (await researchExport(coordinatorGarnier)).rows.map((r) => r[0]);
    const second = (await researchExport(coordinatorGarnier)).rows.map((r) => r[0]);
    expect(second).toEqual(first);
  });

  it("includes the normed scores entered with the reports", async () => {
    const { header, rows } = await researchExport(coordinatorGarnier);
    const column = header.indexOf("hads_anxiety_initial");
    expect(rows.some((r) => typeof r[column] === "number")).toBe(true);
  });

  it("is reserved to the coordination, and audited", async () => {
    await expect(researchExport(secretary)).rejects.toThrow(AccessDeniedError);
    await expect(researchExport(doctorMorel)).rejects.toThrow(AccessDeniedError);
    expect(await db.auditLog.count({ where: { action: "RESEARCH_EXPORT" } })).toBe(4);
  });
});
