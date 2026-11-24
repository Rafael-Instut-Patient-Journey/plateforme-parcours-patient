import type { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import type {
  AppointmentStatus,
  Institute,
  MeasureType,
  QuestionType,
} from "../../src/generated/prisma/enums";
import { DEMO_PASSWORD } from "../../src/modules/auth/demo-accounts";
import { hashPassword } from "../../src/modules/auth/password";
import {
  COMMENTS,
  CONTACT_OPTIONS,
  COORDINATORS,
  DEMO_PATIENT,
  DOCTORS,
  FAQ,
  FIRST_NAMES,
  JOURNEY,
  LAST_NAMES,
  NOTES,
  OTHER_SOIGNANTS,
  RELATIVES,
  SATISFACTION,
  SECRETARIES,
  SUPPORT_OPTIONS,
  WORKSHOPS_DRAFT,
  type QuestionSeed,
} from "./data";
import { Random, clamp } from "./random";

const SEED = 20262027;
const PATIENT_COUNT = 40;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Mean satisfaction (1-5) per month, oldest first: slight improvement with a visible dip. */
const SATISFACTION_TREND = [3.75, 3.85, 3.4, 3.9, 4.05, 4.2];
/** Mean waiting time (minutes) per month, oldest first: the dip matches longer waits. */
const WAIT_TREND = [24, 22, 34, 19, 16, 13];

type AppointmentRow = {
  id: string;
  patientId: string;
  doctorId: string;
  startsAt: Date;
  motive: string;
  status: AppointmentStatus;
  arrivedAt: Date | null;
  calledAt: Date | null;
  startedAt: Date | null;
  endedAt: Date | null;
};

type PatientProfile = {
  id: string;
  institute: Institute;
  primaryDoctor: number;
  bias: number;
  archivedAt: Date | null;
  isDemo: boolean;
  weight: number;
  weightDrift: number;
  systolic: number;
  diastolic: number;
  heartRate: number;
  fatigue: number;
  fatigueDrop: number;
  pain: number;
  painDrop: number;
  activity: number;
  activityGain: number;
};

type AnswerRow = {
  id: string;
  responseId: string;
  questionId: string;
  valueNumber?: number;
  valueText?: string;
  valueJson?: string[];
};

export type SeedSummary = {
  users: number;
  patients: number;
  appointments: number;
  todayAppointments: number;
  waiting: number;
  measures: number;
  notes: number;
  assignments: number;
  responses: number;
  faqItems: number;
  careTeamMembers: number;
  charters: number;
};

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function atMinutes(day: Date, minutesFromMidnight: number): Date {
  const d = new Date(day);
  d.setHours(0, minutesFromMidnight, 0, 0);
  return d;
}

function skipWeekend(day: Date): Date {
  const d = new Date(day);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
}

function slug(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z]+/g, "-");
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, "0");
}

function questionId(questionnaireId: string, order: number): string {
  return `${questionnaireId}_q${order}`;
}

const likert = (value: number) => clamp(Math.round(value), 1, 5);

/** A fictitious relative to contact, for about 60 % of patients (V2). */
function relativeContact(rng2: Random, isDemo: boolean, lastName: string, index: number) {
  if (!isDemo && !rng2.chance(0.6)) return {};
  const [male, female] = isDemo ? RELATIVES[0] : rng2.pick(RELATIVES);
  const feminine = isDemo ? false : rng2.chance(0.5);
  const firstName = isDemo
    ? "Paul"
    : rng2.pick(feminine ? ["Anne", "Claire", "Julie"] : ["Marc", "Paul", "Julien"]);
  return {
    emergencyContactName: `${firstName} ${lastName}`,
    emergencyContactRelation: feminine ? female : male,
    emergencyContactPhone: `06 39 98 ${pad(index + 41)} ${pad(rng2.int(0, 99))}`,
  };
}

/**
 * Fills an empty database with the deterministic demo dataset (PLAN.md §9).
 * Dates are relative to `now` so that "today" always has a live agenda.
 */
export async function seedDatabase(db: PrismaClient, now = new Date()): Promise<SeedSummary> {
  const rng = new Random(SEED);
  // V2 data (other disciplines, care teams, charters, Shaptal) draws from its own
  // stream so that the original dataset, which the tests rely on, is unchanged.
  const rng2 = new Random(SEED + 1);
  const today = startOfDay(now);
  const historyStart = new Date(today.getTime() - 182 * DAY);
  const monthIndex = (date: Date) =>
    clamp(5 - Math.floor((today.getTime() - date.getTime()) / (30.4 * DAY)), 0, 5);
  const progress = (date: Date) =>
    clamp(
      (date.getTime() - historyStart.getTime()) / (today.getTime() - historyStart.getTime()),
      0,
      1,
    );

  const passwordHash = await hashPassword(DEMO_PASSWORD);
  const relativeOf = (isDemo: boolean, lastName: string, index: number) =>
    relativeContact(rng2, isDemo, lastName, index);

  // ── Staff accounts ──────────────────────────────────────────────────────────
  await db.user.createMany({
    data: [
      ...[...DOCTORS, ...OTHER_SOIGNANTS].map((d) => ({
        id: d.id,
        email: d.email,
        name: d.name,
        role: "SOIGNANT" as const,
        discipline: d.discipline,
        specialty: d.specialty,
        passwordHash,
        createdAt: new Date(historyStart.getTime() - 60 * DAY),
      })),
      ...COORDINATORS.map((c) => ({
        id: c.id,
        email: c.email,
        name: c.name,
        role: "COORDINATION" as const,
        passwordHash,
        createdAt: new Date(historyStart.getTime() - 60 * DAY),
      })),
      ...SECRETARIES.map((s) => ({
        id: s.id,
        email: s.email,
        name: s.name,
        role: "SECRETARIAT" as const,
        passwordHash,
        createdAt: new Date(historyStart.getTime() - 60 * DAY),
      })),
    ],
  });

  // ── Patients ────────────────────────────────────────────────────────────────
  const firstNames = rng.sample(FIRST_NAMES, PATIENT_COUNT - 1);
  const lastNames = rng.sample(LAST_NAMES, PATIENT_COUNT - 1);
  const profiles: PatientProfile[] = [];
  const patientRows: Prisma.PatientCreateManyInput[] = [];

  for (let i = 0; i < PATIENT_COUNT; i++) {
    const isDemo = i === 0;
    const id = isDemo ? DEMO_PATIENT.id : `pat_${pad(i + 1, 3)}`;
    const firstName = isDemo ? DEMO_PATIENT.firstName : firstNames[i - 1];
    const lastName = isDemo ? DEMO_PATIENT.lastName : lastNames[i - 1];
    let institute: Institute = isDemo || rng.chance(0.55) ? "RAFAEL" : "HARTMANN";
    if (institute === "HARTMANN" && rng2.chance(0.4)) institute = "SHAPTAL";
    const primaryDoctor = isDemo ? 0 : rng.pick([0, 0, 0, 1, 1, 1, 2, 3]);
    const archivedAt = i >= PATIENT_COUNT - 2 ? new Date(historyStart.getTime() + 95 * DAY) : null;
    const birthDate = isDemo
      ? new Date(`${DEMO_PATIENT.birthDate}T00:00:00.000Z`)
      : new Date(Date.UTC(rng.int(1948, 1996), rng.int(0, 11), rng.int(1, 28)));
    const systolic = rng.int(112, 142);

    profiles.push({
      id,
      institute,
      primaryDoctor,
      bias: isDemo ? 0.25 : rng.normal(0, 0.35),
      archivedAt,
      isDemo,
      weight: isDemo ? 64 : rng.float(52, 92),
      weightDrift: isDemo ? 1.5 : rng.float(-2.5, 1.5),
      systolic,
      diastolic: systolic - rng.int(38, 52),
      heartRate: rng.int(62, 86),
      fatigue: isDemo ? 7 : rng.float(4.5, 8),
      fatigueDrop: isDemo ? 3 : rng.float(0.5, 3),
      pain: isDemo ? 4.5 : rng.float(1.5, 6),
      painDrop: isDemo ? 2.5 : rng.float(0.3, 2.5),
      activity: isDemo ? 30 : rng.int(20, 90),
      activityGain: isDemo ? 90 : rng.int(10, 80),
    });

    patientRows.push({
      id,
      firstName,
      lastName,
      birthDate,
      phone: `06 39 98 ${pad(i + 1)} ${pad(rng.int(0, 99))}`,
      email: isDemo ? DEMO_PATIENT.email : `${slug(firstName)}.${slug(lastName)}@patient.example`,
      institute,
      coordinatorId: isDemo ? COORDINATORS[0].id : rng2.pick(COORDINATORS).id,
      ...relativeOf(isDemo, lastName, i),
      archivedAt,
      createdAt: new Date(historyStart.getTime() - rng.int(10, 200) * DAY),
    });
  }
  await db.patient.createMany({ data: patientRows });

  await db.user.create({
    data: {
      id: DEMO_PATIENT.userId,
      email: DEMO_PATIENT.email,
      name: `${DEMO_PATIENT.firstName} ${DEMO_PATIENT.lastName}`,
      role: "PATIENT",
      patientId: DEMO_PATIENT.id,
      passwordHash,
      createdAt: new Date(historyStart.getTime() - 30 * DAY),
    },
  });

  // ── Questionnaires ──────────────────────────────────────────────────────────
  const questionnaires = [
    { ...SATISFACTION, status: "PUBLISHED" as const },
    { ...JOURNEY, status: "PUBLISHED" as const },
    { ...WORKSHOPS_DRAFT, status: "DRAFT" as const },
  ];
  for (const q of questionnaires) {
    await db.questionnaire.create({
      data: {
        id: q.id,
        title: q.title,
        description: q.description,
        status: q.status,
        createdById: SECRETARIES[0].id,
        createdAt: new Date(historyStart.getTime() - 20 * DAY),
        publishedAt: q.status === "PUBLISHED" ? new Date(historyStart.getTime() - 14 * DAY) : null,
        questions: {
          create: (q.questions as QuestionSeed[]).map((question, index) => ({
            id: questionId(q.id, index + 1),
            order: index + 1,
            label: question.label,
            type: question.type as QuestionType,
            dimension: question.dimension ?? null,
            options: question.options ?? [],
            required: question.required ?? true,
          })),
        },
      },
    });
  }

  // ── Appointment history ─────────────────────────────────────────────────────
  const appointments: AppointmentRow[] = [];
  let appointmentSeq = 0;
  const nextAppointmentId = () => `apt_${pad(++appointmentSeq, 4)}`;

  const completedVisit = (startsAt: Date, meanWait: number) => {
    const arrivedAt = new Date(startsAt.getTime() - rng.int(2, 15) * MINUTE);
    const wait = Math.round(clamp(rng.normal(meanWait, 7), 2, 75));
    const calledAt = new Date(arrivedAt.getTime() + wait * MINUTE);
    const startedAt = new Date(calledAt.getTime() + MINUTE);
    const endedAt = new Date(startedAt.getTime() + rng.int(15, 40) * MINUTE);
    return { arrivedAt, calledAt, startedAt, endedAt };
  };

  for (const profile of profiles) {
    const end = profile.archivedAt ?? today;
    let day = new Date(historyStart.getTime() + rng.int(0, 21) * DAY);
    let visit = 0;
    while (true) {
      day = skipWeekend(day);
      if (day >= end || (profile.isDemo && day.getTime() > today.getTime() - 3 * DAY)) break;
      const doctorIndex = profile.isDemo
        ? visit % 3 === 2
          ? 2
          : 0
        : rng.chance(0.65)
          ? profile.primaryDoctor
          : rng.int(0, DOCTORS.length - 1);
      const doctor = DOCTORS[doctorIndex];
      const startsAt = atMinutes(day, 8 * 60 + 30 + 30 * rng.int(0, 17));
      const roll = rng.next();
      const status: AppointmentStatus = profile.isDemo
        ? "DONE"
        : roll < 0.05
          ? "NO_SHOW"
          : roll < 0.11
            ? "CANCELLED"
            : "DONE";
      const meanWait =
        WAIT_TREND[monthIndex(startsAt)] + (profile.institute === "HARTMANN" ? 3 : 0);
      appointments.push({
        id: nextAppointmentId(),
        patientId: profile.id,
        doctorId: doctor.id,
        startsAt,
        motive: rng.pick(doctor.motives),
        status,
        ...(status === "DONE"
          ? completedVisit(startsAt, meanWait)
          : { arrivedAt: null, calledAt: null, startedAt: null, endedAt: null }),
      });
      visit++;
      day = new Date(day.getTime() + (profile.isDemo ? 21 : rng.int(10, 26)) * DAY);
    }
  }

  // ── Measures and consultation notes ─────────────────────────────────────────
  const measures: Prisma.MeasureCreateManyInput[] = [];
  const notes: Prisma.ConsultationNoteCreateManyInput[] = [];
  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const MEASURE_TYPES: MeasureType[] = [
    "WEIGHT",
    "BLOOD_PRESSURE",
    "HEART_RATE",
    "FATIGUE",
    "PAIN",
    "PHYSICAL_ACTIVITY",
  ];
  const DEMO_MEASURES: MeasureType[] = [
    "WEIGHT",
    "BLOOD_PRESSURE",
    "FATIGUE",
    "PAIN",
    "PHYSICAL_ACTIVITY",
  ];

  const measureValue = (p: PatientProfile, type: MeasureType, t: number) => {
    switch (type) {
      case "WEIGHT":
        return {
          value: Math.round((p.weight + t * p.weightDrift + rng.normal(0, 0.5)) * 10) / 10,
          unit: "kg",
        };
      case "BLOOD_PRESSURE":
        return {
          value: Math.round(p.systolic + rng.normal(0, 5)),
          value2: Math.round(p.diastolic + rng.normal(0, 4)),
          unit: "mmHg",
        };
      case "HEART_RATE":
        return { value: Math.round(p.heartRate + rng.normal(0, 4)), unit: "bpm" };
      case "FATIGUE":
        return {
          value: clamp(Math.round(p.fatigue - t * p.fatigueDrop + rng.normal(0, 0.6)), 0, 10),
          unit: "/10",
        };
      case "PAIN":
        return {
          value: clamp(Math.round(p.pain - t * p.painDrop + rng.normal(0, 0.5)), 0, 10),
          unit: "/10",
        };
      case "PHYSICAL_ACTIVITY":
        return {
          value: Math.max(
            0,
            Math.round((p.activity + t * p.activityGain + rng.normal(0, 8)) / 5) * 5,
          ),
          unit: "min/sem.",
        };
    }
  };

  let measureSeq = 0;
  let noteSeq = 0;
  for (const appointment of appointments) {
    if (appointment.status !== "DONE" || !appointment.startedAt || !appointment.endedAt) continue;
    const profile = profileById.get(appointment.patientId)!;
    const t = progress(appointment.startsAt);
    if (profile.isDemo || rng.chance(0.55)) {
      const types = profile.isDemo ? DEMO_MEASURES : rng.sample(MEASURE_TYPES, rng.int(2, 4));
      for (const type of types) {
        measures.push({
          id: `mes_${pad(++measureSeq, 5)}`,
          patientId: profile.id,
          authorId: appointment.doctorId,
          type,
          ...measureValue(profile, type, t),
          measuredAt: new Date(appointment.startedAt.getTime() + 5 * MINUTE),
        });
      }
    }
    if (profile.isDemo || rng.chance(0.4)) {
      notes.push({
        id: `not_${pad(++noteSeq, 4)}`,
        patientId: profile.id,
        doctorId: appointment.doctorId,
        appointmentId: appointment.id,
        content: rng.pick(NOTES),
        createdAt: appointment.endedAt,
      });
    }
  }

  // ── Questionnaire assignments and responses ─────────────────────────────────
  const assignments: Prisma.QuestionnaireAssignmentCreateManyInput[] = [];
  const responses: Prisma.ResponseCreateManyInput[] = [];
  const answers: AnswerRow[] = [];
  let assignmentSeq = 0;
  let answerSeq = 0;

  const addAnswer = (
    responseId: string,
    qId: string,
    value: Omit<AnswerRow, "id" | "responseId" | "questionId">,
  ) => answers.push({ id: `ans_${pad(++answerSeq, 5)}`, responseId, questionId: qId, ...value });

  const pickComment = (mean: number, waitScore: number) => {
    if (waitScore <= 2 && rng.chance(0.6)) return rng.pick(COMMENTS.negative.slice(0, 2));
    if (mean >= 4.2) return rng.pick(COMMENTS.positive);
    if (mean <= 2.8) return rng.pick(COMMENTS.negative);
    return rng.pick(COMMENTS.neutral);
  };

  const answerSatisfaction = (
    responseId: string,
    profile: PatientProfile,
    appointment: AppointmentRow,
  ) => {
    const base =
      SATISFACTION_TREND[monthIndex(appointment.startsAt)] +
      profile.bias +
      (profile.institute === "HARTMANN" ? -0.12 : 0);
    const wait = (appointment.calledAt!.getTime() - appointment.arrivedAt!.getTime()) / MINUTE;
    const scores = [
      likert(base + 0.15 + rng.normal(0, 0.7)),
      likert(base - 0.35 - (wait - 20) / 25 + rng.normal(0, 0.6)),
      likert(base + 0.35 + rng.normal(0, 0.6)),
      likert(base + rng.normal(0, 0.7)),
    ];
    scores.forEach((score, i) =>
      addAnswer(responseId, questionId(SATISFACTION.id, i + 1), { valueNumber: score }),
    );
    const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
    const nps = clamp(Math.round(((mean - 1) / 4) * 10 + rng.normal(1.3, 1.3)), 0, 10);
    addAnswer(responseId, questionId(SATISFACTION.id, 5), { valueNumber: nps });
    if (rng.chance(0.35)) {
      addAnswer(responseId, questionId(SATISFACTION.id, 6), {
        valueText: pickComment(mean, scores[1]),
      });
    }
  };

  const answerJourney = (responseId: string, profile: PatientProfile, sentAt: Date) => {
    const base =
      SATISFACTION_TREND[monthIndex(sentAt)] +
      profile.bias +
      (profile.institute === "HARTMANN" ? -0.15 : 0.05);
    [base - 0.1, base - 0.25, base + 0.3].forEach((mean, i) =>
      addAnswer(responseId, questionId(JOURNEY.id, i + 1), {
        valueNumber: likert(mean + rng.normal(0, 0.7)),
      }),
    );
    addAnswer(responseId, questionId(JOURNEY.id, 4), {
      valueJson: rng.sample(SUPPORT_OPTIONS, rng.int(1, 3)),
    });
    addAnswer(responseId, questionId(JOURNEY.id, 5), {
      valueText: rng.pick([...CONTACT_OPTIONS, CONTACT_OPTIONS[0], CONTACT_OPTIONS[2]]),
    });
    if (rng.chance(0.3)) {
      addAnswer(responseId, questionId(JOURNEY.id, 6), { valueText: rng.pick(COMMENTS.journey) });
    }
  };

  const assign = (
    questionnaireId: string,
    patientId: string,
    sentAt: Date,
    sentById: string,
    appointmentId: string | null,
    submittedAt: Date | null,
  ) => {
    const id = `asg_${pad(++assignmentSeq, 4)}`;
    const completed = submittedAt !== null && submittedAt < now;
    assignments.push({
      id,
      questionnaireId,
      patientId,
      appointmentId,
      sentById,
      sentAt,
      dueAt: new Date(sentAt.getTime() + 14 * DAY),
      status: completed ? ("COMPLETED" as const) : ("PENDING" as const),
    });
    if (!completed) return null;
    const responseId = `rsp_${id.slice(4)}`;
    responses.push({ id: responseId, assignmentId: id, submittedAt: submittedAt! });
    return responseId;
  };

  for (const appointment of appointments) {
    if (appointment.status !== "DONE") continue;
    const profile = profileById.get(appointment.patientId)!;
    if (!profile.isDemo && !rng.chance(0.9)) continue;
    const sentAt = new Date(appointment.endedAt!.getTime() + 2 * HOUR);
    const answered = profile.isDemo || rng.chance(0.82);
    const submittedAt = answered
      ? new Date(sentAt.getTime() + (profile.isDemo ? 0.5 : rng.float(0.05, 6)) * DAY)
      : null;
    const responseId = assign(
      SATISFACTION.id,
      profile.id,
      sentAt,
      rng.pick(SECRETARIES).id,
      appointment.id,
      submittedAt,
    );
    if (responseId) answerSatisfaction(responseId, profile, appointment);
  }

  for (const waveDay of [35, 95, 155]) {
    for (const profile of profiles) {
      const sentAt = atMinutes(
        skipWeekend(new Date(historyStart.getTime() + (waveDay + rng.int(0, 6)) * DAY)),
        10 * 60,
      );
      if (sentAt >= now || (profile.archivedAt && sentAt >= profile.archivedAt)) continue;
      if (!profile.isDemo && !rng.chance(0.85)) continue;
      const answered = profile.isDemo || rng.chance(0.72);
      const submittedAt = answered ? new Date(sentAt.getTime() + rng.float(0.1, 8) * DAY) : null;
      const responseId = assign(
        JOURNEY.id,
        profile.id,
        sentAt,
        SECRETARIES[0].id,
        null,
        profile.isDemo && submittedAt && submittedAt >= now
          ? new Date(now.getTime() - HOUR)
          : submittedAt,
      );
      if (responseId) answerJourney(responseId, profile, sentAt);
    }
  }

  // ── Today's agenda (relative to now) and upcoming appointments ──────────────
  const anchor = new Date(Math.floor(now.getTime() / (5 * MINUTE)) * 5 * MINUTE);
  const tomorrow = new Date(today.getTime() + DAY);
  const todayAt = (offsetMinutes: number) =>
    new Date(
      clamp(
        anchor.getTime() + offsetMinutes * MINUTE,
        today.getTime() + 7 * HOUR,
        tomorrow.getTime() - 15 * MINUTE,
      ),
    );
  const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * MINUTE);

  const activeOthers = profiles.filter((p) => !p.isDemo && !p.archivedAt);
  const todayPatients = rng.sample(activeOthers, 11);
  const plan: { doctor: number; offset: number; status: AppointmentStatus; demo?: boolean }[] = [
    { doctor: 1, offset: -150, status: "DONE" },
    { doctor: 0, offset: -120, status: "DONE" },
    { doctor: 3, offset: -90, status: "NO_SHOW" },
    { doctor: 0, offset: -60, status: "DONE" },
    { doctor: 1, offset: -30, status: "IN_CONSULTATION" },
    { doctor: 2, offset: -15, status: "ARRIVED" },
    { doctor: 3, offset: -5, status: "ARRIVED" },
    { doctor: 1, offset: 0, status: "ARRIVED" },
    { doctor: 0, offset: 15, status: "SCHEDULED", demo: true },
    { doctor: 0, offset: 45, status: "SCHEDULED" },
    { doctor: 2, offset: 60, status: "SCHEDULED" },
    { doctor: 3, offset: 90, status: "SCHEDULED" },
  ];
  const arrivedMinutesAgo = [22, 12, 4];
  let arrivedIndex = 0;
  let otherIndex = 0;

  for (const slot of plan) {
    const doctor = DOCTORS[slot.doctor];
    const patientId = slot.demo ? DEMO_PATIENT.id : todayPatients[otherIndex++].id;
    const startsAt = todayAt(slot.offset);
    const row: AppointmentRow = {
      id: nextAppointmentId(),
      patientId,
      doctorId: doctor.id,
      startsAt,
      motive: slot.demo ? "Consultation de suivi" : rng.pick(doctor.motives),
      status: slot.status,
      arrivedAt: null,
      calledAt: null,
      startedAt: null,
      endedAt: null,
    };
    if (slot.status === "DONE") {
      row.arrivedAt = minutesAgo(-slot.offset + 8);
      row.calledAt = minutesAgo(-slot.offset - 6);
      row.startedAt = minutesAgo(-slot.offset - 7);
      row.endedAt = minutesAgo(-slot.offset - 32);
    } else if (slot.status === "IN_CONSULTATION") {
      row.arrivedAt = minutesAgo(38);
      row.calledAt = minutesAgo(16);
      row.startedAt = minutesAgo(15);
    } else if (slot.status === "ARRIVED") {
      row.arrivedAt = minutesAgo(arrivedMinutesAgo[arrivedIndex++]);
    }
    appointments.push(row);
  }

  const upcoming = (
    patientId: string,
    doctorIndex: number,
    days: number,
    minutes: number,
    motive?: string,
  ) => {
    const doctor = DOCTORS[doctorIndex];
    appointments.push({
      id: nextAppointmentId(),
      patientId,
      doctorId: doctor.id,
      startsAt: atMinutes(skipWeekend(new Date(today.getTime() + days * DAY)), minutes),
      motive: motive ?? rng.pick(doctor.motives),
      status: "SCHEDULED",
      arrivedAt: null,
      calledAt: null,
      startedAt: null,
      endedAt: null,
    });
  };
  upcoming(DEMO_PATIENT.id, 2, 28, 10 * 60 + 30, "Suivi nutritionnel");
  for (const profile of activeOthers) {
    if (rng.chance(0.6)) {
      upcoming(
        profile.id,
        profile.primaryDoctor,
        rng.int(1, 30),
        8 * 60 + 30 + 30 * rng.int(0, 17),
      );
    }
  }

  // ── V2: visits with the other disciplines (psychology, APA, sophrology) ─────
  const disciplineVisitRate = [0.45, 0.5, 0.2];
  for (const profile of profiles) {
    const end = profile.archivedAt ?? new Date(today.getTime() - (profile.isDemo ? 3 : 1) * DAY);
    OTHER_SOIGNANTS.forEach((soignant, index) => {
      const follows = profile.isDemo ? index < 2 : rng2.chance(disciplineVisitRate[index]);
      if (!follows) return;
      const interval = index === 1 ? [14, 21] : [24, 38];
      let day = new Date(historyStart.getTime() + rng2.int(5, 40) * DAY);
      while (true) {
        day = skipWeekend(day);
        if (day >= end) break;
        const startsAt = atMinutes(day, 9 * 60 + 30 * rng2.int(0, 15));
        const roll = rng2.next();
        const status: AppointmentStatus = profile.isDemo
          ? "DONE"
          : roll < 0.06
            ? "NO_SHOW"
            : roll < 0.11
              ? "CANCELLED"
              : "DONE";
        const row: AppointmentRow = {
          id: nextAppointmentId(),
          patientId: profile.id,
          doctorId: soignant.id,
          startsAt,
          motive: rng2.pick(soignant.motives),
          status,
          arrivedAt: null,
          calledAt: null,
          startedAt: null,
          endedAt: null,
        };
        if (status === "DONE") {
          const meanWait = WAIT_TREND[monthIndex(startsAt)];
          row.arrivedAt = new Date(startsAt.getTime() - rng2.int(2, 12) * MINUTE);
          row.calledAt = new Date(
            row.arrivedAt.getTime() + Math.round(clamp(rng2.normal(meanWait, 6), 2, 60)) * MINUTE,
          );
          row.startedAt = new Date(row.calledAt.getTime() + MINUTE);
          row.endedAt = new Date(row.startedAt.getTime() + rng2.int(30, 50) * MINUTE);
          if (profile.isDemo || rng2.chance(0.5)) {
            notes.push({
              id: `not_${pad(++noteSeq, 4)}`,
              patientId: profile.id,
              doctorId: soignant.id,
              appointmentId: row.id,
              content: rng2.pick(soignant.notes),
              createdAt: row.endedAt,
            });
          }
        }
        appointments.push(row);
        day = new Date(day.getTime() + rng2.int(interval[0], interval[1]) * DAY);
      }
      if (!profile.archivedAt && (profile.isDemo || rng2.chance(0.6))) {
        appointments.push({
          id: nextAppointmentId(),
          patientId: profile.id,
          doctorId: soignant.id,
          startsAt: atMinutes(
            skipWeekend(
              new Date(today.getTime() + (profile.isDemo ? 9 + 7 * index : rng2.int(1, 30)) * DAY),
            ),
            10 * 60 + 30 * rng2.int(0, 10),
          ),
          motive: rng2.pick(soignant.motives),
          status: "SCHEDULED",
          arrivedAt: null,
          calledAt: null,
          startedAt: null,
          endedAt: null,
        });
      }
    });
  }

  // ── V2: care teams (every soignant the patient sees) and charters ───────────
  const soignantIds = new Set<string>([...DOCTORS, ...OTHER_SOIGNANTS].map((d) => d.id));
  const careTeam = new Map<string, Set<string>>();
  for (const appointment of appointments) {
    if (!soignantIds.has(appointment.doctorId)) continue;
    const team = careTeam.get(appointment.patientId) ?? new Set<string>();
    team.add(appointment.doctorId);
    careTeam.set(appointment.patientId, team);
  }
  const careTeamRows: Prisma.CareTeamMemberCreateManyInput[] = [];
  for (const [patientId, team] of careTeam) {
    for (const userId of team) careTeamRows.push({ patientId, userId });
  }

  const charterRows: Prisma.CharterCreateManyInput[] = patientRows.map((patient) => {
    const isDemo = patient.id === DEMO_PATIENT.id;
    const created = new Date(patient.createdAt as Date);
    return {
      patientId: patient.id!,
      signedAt: new Date(Math.min(created.getTime() + rng2.int(5, 25) * DAY, today.getTime())),
      researchConsent: isDemo || rng2.chance(0.82),
      sharingConsent: isDemo || rng2.chance(0.88),
      softwareConsent: true,
      recordedById: patient.coordinatorId ?? COORDINATORS[0].id,
    };
  });

  // ── FAQ ─────────────────────────────────────────────────────────────────────
  for (const [categoryIndex, category] of FAQ.entries()) {
    await db.faqCategory.create({
      data: {
        id: `faq_cat_${categoryIndex + 1}`,
        name: category.name,
        order: categoryIndex + 1,
        items: {
          create: category.items.map((item, itemIndex) => ({
            id: `faq_${categoryIndex + 1}_${itemIndex + 1}`,
            question: item.question,
            answer: item.answer,
            order: itemIndex + 1,
            published: item.published ?? true,
          })),
        },
      },
    });
  }

  // ── Bulk inserts ────────────────────────────────────────────────────────────
  await db.appointment.createMany({ data: appointments });
  await db.measure.createMany({ data: measures });
  await db.consultationNote.createMany({ data: notes });
  await db.questionnaireAssignment.createMany({ data: assignments });
  await db.response.createMany({ data: responses });
  await db.answer.createMany({ data: answers });
  await db.careTeamMember.createMany({ data: careTeamRows });
  await db.charter.createMany({ data: charterRows });

  const todayAppointments = appointments.filter(
    (a) => a.startsAt >= today && a.startsAt < tomorrow,
  );
  return {
    users: DOCTORS.length + OTHER_SOIGNANTS.length + COORDINATORS.length + SECRETARIES.length + 1,
    patients: patientRows.length,
    appointments: appointments.length,
    todayAppointments: todayAppointments.length,
    waiting: todayAppointments.filter((a) => a.status === "ARRIVED").length,
    measures: measures.length,
    notes: notes.length,
    assignments: assignments.length,
    responses: responses.length,
    faqItems: FAQ.reduce((total, c) => total + c.items.length, 0),
    careTeamMembers: careTeamRows.length,
    charters: charterRows.length,
  };
}

/** Empties every table (used by `npm run demo:reset`). */
export async function truncateAll(db: PrismaClient): Promise<void> {
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE
      "CareTeamMember", "Charter",
      "Answer", "Response", "QuestionnaireAssignment", "Question", "Questionnaire",
      "ConsultationNote", "Measure", "Appointment", "AuditLog", "FaqItem", "FaqCategory",
      "User", "Patient"
    RESTART IDENTITY CASCADE
  `);
}
