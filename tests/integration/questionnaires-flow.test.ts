import { beforeAll, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import { AccessDeniedError } from "@/modules/auth/errors";
import { listPatients } from "@/modules/patients/service";
import {
  addQuestion,
  assignQuestionnaire,
  createQuestionnaire,
  deleteQuestion,
  getAssignmentForAnswering,
  getQuestionnaire,
  getResponse,
  listOwnAssignments,
  listResponses,
  moveQuestion,
  publishQuestionnaire,
  saveDraft,
  submitResponse,
} from "@/modules/questionnaires/service";
import { doctorBesson, doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

beforeAll(resetDatabase);

const likert = {
  label: "Comment jugez-vous l'accueil ?",
  type: "LIKERT_5",
  required: true,
  dimension: "WELCOME",
  options: [],
};
const text = {
  label: "Un commentaire ?",
  type: "FREE_TEXT",
  required: false,
  dimension: null,
  options: [],
};

describe("questionnaire builder", () => {
  let id: string;

  it("lets the secretariat create a draft and add questions of every type", async () => {
    ({ id } = await createQuestionnaire(secretary, { title: "Test atelier", description: "" }));
    await addQuestion(secretary, id, likert);
    await addQuestion(secretary, id, {
      ...likert,
      label: "Recommanderiez-vous ?",
      type: "NPS_0_10",
      dimension: null,
    });
    await addQuestion(secretary, id, {
      label: "Quel atelier ?",
      type: "SINGLE_CHOICE",
      required: true,
      dimension: null,
      options: ["Yoga", "Sophrologie"],
    });
    await addQuestion(secretary, id, {
      label: "Quels jours ?",
      type: "MULTI_CHOICE",
      required: false,
      dimension: null,
      options: ["Lundi", "Jeudi"],
    });
    await addQuestion(secretary, id, text);
    const q = await getQuestionnaire(secretary, id);
    expect(q?.questions.map((x) => x.type)).toEqual([
      "LIKERT_5",
      "NPS_0_10",
      "SINGLE_CHOICE",
      "MULTI_CHOICE",
      "FREE_TEXT",
    ]);
  });

  it("reorders and deletes questions while keeping a contiguous order", async () => {
    const before = (await getQuestionnaire(secretary, id))!.questions;
    await moveQuestion(secretary, before[4].id, "up");
    await deleteQuestion(secretary, before[0].id);
    const after = (await getQuestionnaire(secretary, id))!.questions;
    expect(after.map((q) => q.order)).toEqual([1, 2, 3, 4]);
    expect(after.map((q) => q.type)).toEqual([
      "NPS_0_10",
      "SINGLE_CHOICE",
      "FREE_TEXT",
      "MULTI_CHOICE",
    ]);
  });

  it("locks the questions once published", async () => {
    await publishQuestionnaire(secretary, id);
    await expect(addQuestion(secretary, id, text)).rejects.toThrow(BusinessError);
  });

  it("refuses template management to doctors and patients", async () => {
    await expect(createQuestionnaire(doctorMorel, { title: "Interdit" })).rejects.toThrow(
      AccessDeniedError,
    );
    await expect(createQuestionnaire(patientCamille, { title: "Interdit" })).rejects.toThrow(
      AccessDeniedError,
    );
    await expect(publishQuestionnaire(doctorMorel, id)).rejects.toThrow(AccessDeniedError);
  });

  it("refuses to publish an empty questionnaire or send a draft", async () => {
    const empty = await createQuestionnaire(secretary, { title: "Vide" });
    await expect(publishQuestionnaire(secretary, empty.id)).rejects.toThrow(BusinessError);
    await expect(
      assignQuestionnaire(secretary, { questionnaireId: empty.id, patientIds: ["pat_001"] }),
    ).rejects.toThrow(BusinessError);
  });
});

describe("sending, answering and reading responses", () => {
  let assignmentId: string;

  it("sends once per pending questionnaire (duplicates are skipped)", async () => {
    const first = await assignQuestionnaire(secretary, {
      questionnaireId: "qst_satisfaction",
      patientIds: ["pat_001"],
    });
    expect(first).toEqual({ created: 1, skipped: 0 });
    const again = await assignQuestionnaire(doctorMorel, {
      questionnaireId: "qst_satisfaction",
      patientIds: ["pat_001"],
    });
    expect(again).toEqual({ created: 0, skipped: 1 });
    const pending = (await listOwnAssignments(patientCamille)).filter(
      (a) => a.status === "PENDING",
    );
    expect(pending).toHaveLength(1);
    assignmentId = pending[0].id;
  });

  it("refuses sending to patients outside the doctor's scope, and to patients", async () => {
    const mine = new Set((await listPatients(doctorBesson)).map((p) => p.id));
    const outsider = (await listPatients(secretary)).find((p) => !mine.has(p.id))!;
    await expect(
      assignQuestionnaire(doctorBesson, {
        questionnaireId: "qst_satisfaction",
        patientIds: [outsider.id],
      }),
    ).rejects.toThrow(NotFoundError);
    await expect(
      assignQuestionnaire(patientCamille, {
        questionnaireId: "qst_satisfaction",
        patientIds: ["pat_001"],
      }),
    ).rejects.toThrow(AccessDeniedError);
  });

  it("hides the assignment from any other patient", async () => {
    const other = { ...patientCamille, id: "x", patientId: "pat_002" };
    await expect(getAssignmentForAnswering(other, assignmentId)).rejects.toThrow(NotFoundError);
    await expect(submitResponse(other, assignmentId, {})).rejects.toThrow(NotFoundError);
  });

  it("saves a draft and restores it", async () => {
    const { questions } = await getAssignmentForAnswering(patientCamille, assignmentId);
    await saveDraft(patientCamille, assignmentId, {
      step: 2,
      answers: { [questions[0].id]: 5, [questions[1].id]: 9 },
    });
    const resumed = await getAssignmentForAnswering(patientCamille, assignmentId);
    expect(resumed.draft.step).toBe(2);
    expect(resumed.draft.answers[questions[0].id]).toBe(5);
  });

  it("validates the submission on the server, then completes it exactly once", async () => {
    const { questions } = await getAssignmentForAnswering(patientCamille, assignmentId);
    await expect(
      submitResponse(patientCamille, assignmentId, { [questions[0].id]: 5 }),
    ).rejects.toThrow(BusinessError);
    const answers = Object.fromEntries(
      questions.map((q) => [
        q.id,
        q.type === "NPS_0_10" ? 9 : q.type === "FREE_TEXT" ? "Très bon accueil." : 4,
      ]),
    );
    await submitResponse(patientCamille, assignmentId, answers);
    await expect(submitResponse(patientCamille, assignmentId, answers)).rejects.toThrow(
      ConflictError,
    );

    const stored = await db.questionnaireAssignment.findUniqueOrThrow({
      where: { id: assignmentId },
      select: {
        status: true,
        draftAnswers: true,
        response: { select: { _count: { select: { answers: true } } } },
      },
    });
    expect(stored.status).toBe("COMPLETED");
    expect(stored.draftAnswers).toBeNull();
    expect(stored.response?._count.answers).toBe(6);
  });

  it("shows the response to the secretariat and to the patient's doctor only", async () => {
    const forSecretary = await getResponse(secretary, assignmentId);
    expect(forSecretary?.items.find((i) => i.question.type === "FREE_TEXT")?.valueText).toBe(
      "Très bon accueil.",
    );
    expect((await getResponse(doctorMorel, assignmentId))?.patient.id).toBe("pat_001");
    await expect(getResponse(doctorBesson, assignmentId)).rejects.toThrow(NotFoundError);
    await expect(getResponse(patientCamille, assignmentId)).rejects.toThrow(AccessDeniedError);

    const latest = await listResponses(secretary, "qst_satisfaction");
    expect(latest.items[0].assignmentId).toBe(assignmentId);
    const bessonView = await listResponses(doctorBesson, "qst_satisfaction");
    expect(bessonView.items.some((r) => r.assignmentId === assignmentId)).toBe(false);
    expect(bessonView.total).toBeLessThan(latest.total);
  });
});
