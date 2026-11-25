import type { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import type {
  AppointmentMode,
  AppointmentStatus,
  Discipline,
  Institute,
  MeasureType,
  PathwayStatus,
  QuestionType,
  ReferralChannel,
  ReferralNeed,
  ReviewKind,
} from "../../src/generated/prisma/enums";
import { hdjSessions } from "../../src/modules/pathways/rules";
import { DISCIPLINE_SCORES, MEASURE_META, SCORE_TYPES } from "../../src/modules/clinical/measures";
import { upcomingRctDate } from "../../src/modules/rct/rules";
import { DEMO_PASSWORD } from "../../src/modules/auth/demo-accounts";
import { hashPassword } from "../../src/modules/auth/password";
import {
  COMMENTS,
  CONTACT_OPTIONS,
  COORDINATORS,
  DEMO_PATIENT,
  DISCIPLINE_REPORTS,
  DOCTORS,
  FAQ,
  FIRST_NAMES,
  HDJ_PENDING,
  JOURNEY,
  LAST_NAMES,
  NEW_REFERRALS,
  NOTES,
  OBJECTIVES_BY_NEED,
  OTHER_SOIGNANTS,
  PATIENT_MESSAGES,
  QUALITY_OF_LIFE,
  RCT_DECISIONS,
  RCT_REASONS,
  REFERRERS,
  RELATIVES,
  REVIEW_TEXTS,
  SATISFACTION,
  SECRETARIES,
  STAFF_REPLIES,
  SUPPORT_OPTIONS,
  THANKS,
  WELL_BEING,
  WORKSHOPS_DRAFT,
  type QuestionSeed,
} from "./data";
import { demoPdf } from "./demo-pdf";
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
  mode?: AppointmentMode;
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
  referrals: number;
  pathways: number;
  reviews: number;
  absenceChecks: number;
  recalls: number;
  documents: number;
  messages: number;
  rctItems: number;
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

type Referrer = { readonly name: string; readonly organisation: string | null };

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
    { ...SATISFACTION, status: "PUBLISHED" as const, category: "SATISFACTION" as const },
    { ...JOURNEY, status: "PUBLISHED" as const, category: "SATISFACTION" as const },
    { ...WORKSHOPS_DRAFT, status: "DRAFT" as const, category: "SATISFACTION" as const },
    { ...QUALITY_OF_LIFE, status: "PUBLISHED" as const, category: "QUALITE_DE_VIE" as const },
    { ...WELL_BEING, status: "PUBLISHED" as const, category: "PSYCHOLOGIQUE" as const },
  ];
  for (const q of questionnaires) {
    await db.questionnaire.create({
      data: {
        id: q.id,
        title: q.title,
        description: q.description,
        status: q.status,
        category: q.category,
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
      default:
        throw new Error(`No seeded follow-up values for ${type}`);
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

  // ── V2: pathways (referral → HDJ → reviews) and clinical questionnaires ────
  const referralRows: Prisma.ReferralCreateManyInput[] = [];
  const pathwayRows: Prisma.PathwayCreateManyInput[] = [];
  const objectiveRows: Prisma.PathwayObjectiveCreateManyInput[] = [];
  const careRows: Prisma.PathwayCareCreateManyInput[] = [];
  const reviewRows: Prisma.ReviewCreateManyInput[] = [];
  const newPatientRows: Prisma.PatientCreateManyInput[] = [];
  const NEEDS: ReferralNeed[] = [
    "ANXIETE",
    "TABAC",
    "DOULEUR",
    "DENUTRITION",
    "PERTE_MUSCULAIRE",
    "FATIGUE",
  ];
  const disciplineOf = new Map<string, Discipline>(
    [...DOCTORS, ...OTHER_SOIGNANTS].map((d) => [d.id, d.discipline]),
  );
  const firstVisit = new Map<string, Date>();
  for (const a of appointments) {
    const first = firstVisit.get(a.patientId);
    if (!first || a.startsAt < first) firstVisit.set(a.patientId, a.startsAt);
  }
  /** The day-hospital assessment, a few working days before the first care. */
  const hdjBefore = (date: Date) => {
    let d = new Date(date.getTime() - rng2.int(2, 6) * DAY);
    while (d.getDay() === 0 || d.getDay() === 6) d = new Date(d.getTime() - DAY);
    return atMinutes(d, 8 * 60 + 30);
  };
  const reviewSeeds: { id: string; patientId: string; date: Date; index: number }[] = [];
  let reviewSeq = 0;

  for (const [i, patient] of patientRows.entries()) {
    const profile = profiles[i];
    const patientId = patient.id!;
    const coordinatorId = patient.coordinatorId!;
    const start = hdjBefore(firstVisit.get(patientId) ?? today);
    const roll = rng2.next();
    const channel: ReferralChannel = profile.isDemo
      ? "MEDECIN_PARTENAIRE"
      : roll < 0.45
        ? "FONDATEUR"
        : roll < 0.8
          ? "MEDECIN_PARTENAIRE"
          : "SITE_WEB";
    const referrer = profile.isDemo
      ? REFERRERS.MEDECIN_PARTENAIRE[0]
      : rng2.pick<Referrer>(REFERRERS[channel]);
    const needs: ReferralNeed[] = profile.isDemo
      ? ["FATIGUE", "DENUTRITION"]
      : rng2.sample(NEEDS, rng2.int(1, 3));
    const referralAt = new Date(start.getTime() - rng2.int(18, 35) * DAY);
    const decidedAt = new Date(
      Math.min(
        referralAt.getTime() + (channel === "SITE_WEB" ? rng2.int(8, 14) : rng2.int(1, 5)) * DAY,
        start.getTime() - 3 * DAY,
      ),
    );
    const referralId = `ref_${pad(i + 1, 3)}`;
    referralRows.push({
      id: referralId,
      channel,
      referrerName: referrer.name,
      referrerOrganisation: referrer.organisation,
      firstName: patient.firstName,
      lastName: patient.lastName,
      birthDate: patient.birthDate,
      phone: patient.phone,
      email: patient.email,
      institute: patient.institute,
      needs,
      urgent: !profile.isDemo && rng2.chance(0.15),
      comment: "",
      status: "ACCEPTEE",
      decidedAt,
      decidedById: coordinatorId,
      patientId,
      createdById: rng2.pick(SECRETARIES).id,
      createdAt: referralAt,
    });

    const end = profile.archivedAt;
    const status: PathwayStatus = end ? (rng2.chance(0.5) ? "TERMINE" : "INTERROMPU") : "EN_COURS";
    const pathwayId = `pth_${pad(i + 1, 3)}`;
    const limit = end ?? today;
    const dates: { kind: ReviewKind; date: Date }[] = [{ kind: "INITIAL", date: start }];
    for (let k = 1; ; k++) {
      // The demo patient has one follow-up and an overdue next review (demo of the reminder).
      const offset = profile.isDemo ? 80 : 75 * k + rng2.int(-6, 8);
      const date = atMinutes(skipWeekend(new Date(start.getTime() + offset * DAY)), 14 * 60);
      if (date >= limit || (profile.isDemo && k > 1)) break;
      dates.push({ kind: "SUIVI", date });
    }
    if (status === "TERMINE") dates.push({ kind: "FINAL", date: end! });
    for (const { kind, date } of dates) {
      const id = `rev_${pad(++reviewSeq, 4)}`;
      reviewRows.push({
        id,
        pathwayId,
        kind,
        date,
        authorId: coordinatorId,
        summary: rng2.pick(REVIEW_TEXTS[kind]),
        patientFeedback: kind === "INITIAL" ? "" : rng2.pick(REVIEW_TEXTS.FEEDBACK),
        createdAt: date,
      });
      reviewSeeds.push({
        id,
        patientId,
        date,
        index: reviewSeeds.filter((r) => r.patientId === patientId).length,
      });
    }
    const lastReview = dates.at(-1)!.date;
    pathwayRows.push({
      id: pathwayId,
      patientId,
      referralId,
      coordinatorId,
      status,
      hdjAt: start,
      hdjConvokedAt: new Date(start.getTime() - 7 * DAY),
      startedAt: start,
      nextReviewDueAt: status === "EN_COURS" ? new Date(lastReview.getTime() + 75 * DAY) : null,
      endedAt: end ?? null,
      endReason:
        status === "TERMINE"
          ? "Bilan final"
          : status === "INTERROMPU"
            ? rng2.pick(REVIEW_TEXTS.INTERRUPTED)
            : null,
      createdAt: decidedAt,
    });
    needs.forEach((need, n) =>
      objectiveRows.push({
        pathwayId,
        label: OBJECTIVES_BY_NEED[need],
        status:
          status === "TERMINE" ? "ATTEINT" : dates.length > 2 && n === 0 ? "ATTEINT" : "EN_COURS",
        createdAt: start,
      }),
    );
    // Supportive cares of the care team (the oncologist and the GP are the medical follow-up).
    const disciplines = [
      ...new Set([...(careTeam.get(patientId) ?? [])].map((id) => disciplineOf.get(id)!)),
    ].filter((d) => d !== "ONCOLOGIE" && d !== "MEDECINE_GENERALE");
    for (const discipline of disciplines) {
      careRows.push({
        pathwayId,
        discipline,
        status: status === "EN_COURS" ? "EN_COURS" : "TERMINE",
        createdAt: start,
      });
    }
    if (status === "EN_COURS" && (profile.isDemo || rng2.chance(0.12))) {
      const candidates = (
        ["SOPHROLOGIE", "PSYCHOLOGIE", "ACTIVITE_PHYSIQUE"] as Discipline[]
      ).filter((d) => !(disciplines as Discipline[]).includes(d));
      if (candidates.length > 0) {
        careRows.push({
          pathwayId,
          discipline: profile.isDemo ? "SOPHROLOGIE" : rng2.pick(candidates),
          status: "PROPOSE",
          createdAt: lastReview,
        });
      }
    }
  }

  // Quality-of-life and well-being questionnaires at each review, slowly improving.
  const baseLevel = new Map<string, number>();
  for (const review of reviewSeeds) {
    const profile = profileById.get(review.patientId)!;
    if (!baseLevel.has(review.patientId)) {
      baseLevel.set(
        review.patientId,
        profile.isDemo ? 2.6 : clamp(rng2.normal(2.9, 0.45), 1.8, 3.8),
      );
    }
    const level =
      baseLevel.get(review.patientId)! +
      review.index * (profile.isDemo ? 0.45 : rng2.float(0.05, 0.35));
    for (const [qIndex, q] of [QUALITY_OF_LIFE, WELL_BEING].entries()) {
      const id = `asg_${pad(++assignmentSeq, 4)}`;
      const submittedAt = new Date(review.date.getTime() + rng2.float(0.1, 3) * DAY);
      const completed = (profile.isDemo || rng2.chance(0.85)) && submittedAt < now;
      assignments.push({
        id,
        questionnaireId: q.id,
        patientId: review.patientId,
        reviewId: review.id,
        sentById: COORDINATORS[0].id,
        sentAt: review.date,
        dueAt: new Date(review.date.getTime() + 14 * DAY),
        status: completed ? "COMPLETED" : "PENDING",
      });
      if (!completed) continue;
      const responseId = `rsp_${id.slice(4)}`;
      responses.push({ id: responseId, assignmentId: id, submittedAt });
      q.questions.forEach((_, n) =>
        addAnswer(responseId, questionId(q.id, n + 1), {
          valueNumber: likert(level - 0.1 * qIndex + rng2.normal(0, 0.55)),
        }),
      );
    }
  }

  // Requests accepted recently: new patients whose day-hospital assessment is to come.
  const sessions = hdjSessions(now, 3);
  for (const [n, p] of HDJ_PENDING.entries()) {
    const email = `${slug(p.firstName)}.${slug(p.lastName)}@patient.example`;
    const birthDate = new Date(Date.UTC(rng2.int(1950, 1990), rng2.int(0, 11), rng2.int(1, 28)));
    const phone = `06 39 98 ${pad(90 + n)} ${pad(rng2.int(0, 99))}`;
    const coordinatorId = COORDINATORS[n % COORDINATORS.length].id;
    const decidedAt = new Date(today.getTime() - (4 + n) * DAY);
    newPatientRows.push({
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName,
      birthDate,
      phone,
      email,
      institute: p.institute,
      coordinatorId,
      createdAt: decidedAt,
    });
    const referralId = `ref_${pad(41 + n, 3)}`;
    referralRows.push({
      id: referralId,
      channel: n % 2 === 0 ? "FONDATEUR" : "MEDECIN_PARTENAIRE",
      referrerName:
        n % 2 === 0 ? REFERRERS.FONDATEUR[n % 2].name : REFERRERS.MEDECIN_PARTENAIRE[1].name,
      referrerOrganisation:
        n % 2 === 0
          ? REFERRERS.FONDATEUR[0].organisation
          : REFERRERS.MEDECIN_PARTENAIRE[1].organisation,
      firstName: p.firstName,
      lastName: p.lastName,
      birthDate,
      phone,
      email,
      institute: p.institute,
      needs: [...p.needs],
      urgent: p.urgent,
      comment: p.urgent ? "Chirurgie prévue dans un mois." : "",
      status: "ACCEPTEE",
      decidedAt,
      decidedById: coordinatorId,
      patientId: p.id,
      createdById: SECRETARIES[0].id,
      createdAt: new Date(decidedAt.getTime() - 2 * DAY),
    });
    pathwayRows.push({
      id: `pth_${pad(41 + n, 3)}`,
      patientId: p.id,
      referralId,
      coordinatorId,
      status: "HDJ_A_PLANIFIER",
      hdjAt: p.session === null ? null : sessions[p.session],
      hdjConvokedAt: p.convoked ? new Date(now.getTime() - DAY) : null,
      createdAt: decidedAt,
    });
  }

  // Requests still open (to treat, before the commission) or refused.
  for (const [n, r] of NEW_REFERRALS.entries()) {
    const createdAt = new Date(now.getTime() - r.days * DAY - rng2.int(1, 8) * HOUR);
    const referrer = rng2.pick<Referrer>(REFERRERS[r.channel]);
    referralRows.push({
      id: `ref_${pad(51 + n, 3)}`,
      channel: r.channel,
      referrerName: referrer.name,
      referrerOrganisation: referrer.organisation,
      firstName: r.firstName,
      lastName: r.lastName,
      birthDate: new Date(Date.UTC(rng2.int(1950, 1990), rng2.int(0, 11), rng2.int(1, 28))),
      phone: `06 39 98 ${pad(70 + n)} ${pad(rng2.int(0, 99))}`,
      email: `${slug(r.firstName)}.${slug(r.lastName)}@patient.example`,
      institute: rng2.pick(["RAFAEL", "HARTMANN", "SHAPTAL"] as const),
      needs: [...r.needs],
      urgent: r.urgent,
      comment: r.urgent ? "Chirurgie programmée : sevrage tabagique à anticiper." : "",
      status: r.status,
      decidedAt: r.status === "REFUSEE" ? new Date(createdAt.getTime() + 10 * DAY) : null,
      decidedById: r.status === "REFUSEE" ? COORDINATORS[1].id : null,
      decisionComment:
        r.status === "REFUSEE"
          ? "Hors critères d'éligibilité : suivi déjà assuré par ailleurs."
          : null,
      createdById: SECRETARIES[n % SECRETARIES.length].id,
      createdAt,
    });
  }

  // ── V2: appointments by phone, absences, patients to call back ─────────────
  const phoneDisciplines = new Set(["usr_soi_petit", "usr_soi_roux", "usr_doc_besson"]);
  for (const a of appointments) {
    if (a.startsAt >= today && a.startsAt < tomorrow) continue; // today's agenda stays on site
    if (phoneDisciplines.has(a.doctorId) && rng2.chance(0.2)) a.mode = "TELEPHONE";
  }

  // Two followed patients missed their last two appointments: « perdu de vue » alert.
  const lastDone = new Map<string, Date>();
  for (const a of appointments) {
    if (a.status !== "DONE") continue;
    const last = lastDone.get(a.patientId);
    if (!last || a.startsAt > last) lastDone.set(a.patientId, a.startsAt);
  }
  const lostCandidates = profiles
    .filter((p) => !p.isDemo && !p.archivedAt && !todayPatients.some((t) => t.id === p.id))
    .map((p) => ({ profile: p, last: lastDone.get(p.id) ?? historyStart }))
    .sort((a, b) => a.last.getTime() - b.last.getTime())
    .slice(0, 2);
  for (const { profile, last } of lostCandidates) {
    // Their next appointments are dropped: they no longer come.
    for (let k = appointments.length - 1; k >= 0; k--) {
      const a = appointments[k];
      if (a.patientId === profile.id && a.startsAt >= today) appointments.splice(k, 1);
    }
    // Both absences fall after the last visit, so that they are consecutive.
    const gap = Math.max(4, Math.floor((today.getTime() - last.getTime()) / DAY));
    for (const daysAgo of [Math.round(gap * 0.6), Math.max(2, Math.round(gap * 0.2))]) {
      const day = new Date(today.getTime() - daysAgo * DAY);
      while (day.getDay() === 0 || day.getDay() === 6) day.setDate(day.getDate() - 1);
      appointments.push({
        id: nextAppointmentId(),
        patientId: profile.id,
        doctorId: DOCTORS[profile.primaryDoctor].id,
        startsAt: atMinutes(day, 10 * 60),
        motive: "Consultation de suivi",
        status: "NO_SHOW",
        arrivedAt: null,
        calledAt: null,
        startedAt: null,
        endedAt: null,
      });
    }
  }

  const absenceRows: Prisma.AbsenceCheckCreateManyInput[] = [];
  const recallRows: Prisma.RecallEntryCreateManyInput[] = [];
  const attemptRows: Prisma.RecallAttemptCreateManyInput[] = [];
  const recalled = new Set<string>();
  let recallSeq = 0;
  const addRecall = (
    patientId: string,
    reason: "ABSENCE" | "INJOIGNABLE" | "RDV_A_FIXER",
    createdAt: Date,
    failedAttempts: number,
    note = "",
  ) => {
    if (recalled.has(patientId)) return;
    recalled.add(patientId);
    const id = `rcl_${pad(++recallSeq, 3)}`;
    recallRows.push({
      id,
      patientId,
      reason,
      note,
      createdAt,
      createdById: rng2.pick(SECRETARIES).id,
    });
    for (let n = 0; n < failedAttempts; n++) {
      attemptRows.push({
        entryId: id,
        at: new Date(
          createdAt.getTime() + (n + 1) * rng2.int(1, 3) * DAY + 10 * HOUR + n * 25 * 60_000,
        ),
        byId: rng2.pick(SECRETARIES).id,
        channel: (["APPEL", "SMS", "EMAIL"] as const)[n % 3],
        outcome: n % 2 === 0 ? "INJOIGNABLE" : "MESSAGE_LAISSE",
      });
    }
  };
  for (const a of appointments) {
    if (a.status !== "NO_SHOW") continue;
    const recent = a.startsAt.getTime() > today.getTime() - 21 * DAY;
    const resolution = recent ? null : rng2.chance(0.75) ? "TOUJOURS_SUIVI" : "A_RAPPELER";
    absenceRows.push({
      appointmentId: a.id,
      patientId: a.patientId,
      assigneeId: a.doctorId,
      createdAt: new Date(a.startsAt.getTime() + 2 * HOUR),
      resolvedAt: resolution ? new Date(a.startsAt.getTime() + DAY) : null,
      resolvedById: resolution ? a.doctorId : null,
      resolution,
    });
  }
  for (const [n, { profile }] of lostCandidates.entries()) {
    addRecall(profile.id, "ABSENCE", new Date(today.getTime() - 18 * DAY), n === 0 ? 3 : 1);
  }
  const deskCalls = rng2.sample(
    profiles.filter((p) => !p.isDemo && !p.archivedAt && !recalled.has(p.id)),
    5,
  );
  deskCalls.forEach((profile, n) =>
    addRecall(
      profile.id,
      n < 3 ? "INJOIGNABLE" : "RDV_A_FIXER",
      new Date(today.getTime() - rng2.int(1, 25) * DAY),
      rng2.int(0, 2),
      n < 3 ? "Numéro sans réponse lors de la prise de rendez-vous." : "",
    ),
  );
  // A few calls already resolved.
  for (const profile of rng2.sample(
    profiles.filter((p) => !p.isDemo && !p.archivedAt && !recalled.has(p.id)),
    4,
  )) {
    recalled.add(profile.id);
    const createdAt = new Date(today.getTime() - rng2.int(20, 60) * DAY);
    recallRows.push({
      id: `rcl_${pad(++recallSeq, 3)}`,
      patientId: profile.id,
      reason: "INJOIGNABLE",
      status: "RESOLU",
      createdAt,
      createdById: SECRETARIES[0].id,
      resolvedAt: new Date(createdAt.getTime() + 3 * DAY),
      resolvedById: SECRETARIES[1].id,
      resolution: "Patient joint, rendez-vous reprogrammé.",
    });
  }

  // ── Phase 11: discipline reports with normed scores, documents ──────────────
  // Every report carries its author's discipline (no random draw).
  for (const note of notes) note.discipline = disciplineOf.get(note.doctorId) ?? null;

  /** A plausible first value of a score, and its value a few weeks later. */
  const scorePair = (type: MeasureType): [number, number] => {
    const { min, max } = MEASURE_META[type];
    const bound = (v: number) => clamp(v, min, max);
    switch (type) {
      case "ECOG": {
        const first = rng2.int(1, 2);
        return [first, bound(first - (rng2.chance(0.5) ? 1 : 0))];
      }
      case "HADS_ANXIETY":
      case "HADS_DEPRESSION": {
        const first = bound(Math.round(rng2.normal(type === "HADS_ANXIETY" ? 10 : 8, 3)));
        return [first, bound(first - rng2.int(0, 4))];
      }
      case "MNA_SF": {
        const first = rng2.int(7, 12);
        return [first, bound(first + rng2.int(0, 2))];
      }
      case "DN4": {
        const first = rng2.int(2, 6);
        return [first, bound(first - rng2.int(0, 2))];
      }
      case "PSS_10": {
        const first = bound(Math.round(rng2.normal(22, 5)));
        return [first, bound(first - rng2.int(2, 6))];
      }
      case "SIX_MINUTE_WALK": {
        const first = bound(Math.round(rng2.normal(380, 60)));
        return [first, bound(first + rng2.int(15, 60))];
      }
      case "GRIP_STRENGTH": {
        const first = bound(Math.round(rng2.normal(24, 6) * 2) / 2);
        return [first, bound(first + Math.round(rng2.float(0.5, 3) * 2) / 2)];
      }
      default:
        throw new Error(`No seeded score values for ${type}`);
    }
  };
  for (const pathway of pathwayRows) {
    if (!pathway.startedAt) continue;
    const start = new Date(pathway.startedAt);
    const limit = pathway.endedAt ? new Date(pathway.endedAt) : now;
    for (const soignantId of careTeam.get(pathway.patientId) ?? []) {
      const discipline = disciplineOf.get(soignantId);
      if (!discipline) continue;
      const types = DISCIPLINE_SCORES[discipline].filter((t) => SCORE_TYPES.includes(t));
      const pairs = types.map((type) => [type, scorePair(type)] as const);
      const dayAfter = (days: number, minutes: number) =>
        atMinutes(skipWeekend(new Date(start.getTime() + days * DAY)), minutes);
      const moments = [
        { at: dayAfter(rng2.int(3, 12), 11 * 60), followUp: false },
        { at: dayAfter(rng2.int(55, 80), 15 * 60 + 30), followUp: true },
      ];
      for (const { at, followUp } of moments) {
        if (at >= limit) continue;
        const noteId = `not_${pad(++noteSeq, 4)}`;
        notes.push({
          id: noteId,
          patientId: pathway.patientId,
          doctorId: soignantId,
          discipline,
          content: DISCIPLINE_REPORTS[discipline][followUp ? "followUp" : "initial"],
          createdAt: at,
        });
        for (const [type, [first, later]] of pairs) {
          measures.push({
            id: `mes_${pad(++measureSeq, 5)}`,
            patientId: pathway.patientId,
            authorId: soignantId,
            type,
            value: followUp ? later : first,
            unit: MEASURE_META[type].unit,
            measuredAt: at,
            noteId,
          });
        }
      }
    }
  }

  // The initial file sent with each accepted request (two awaited ones still missing),
  // and a few results filed by the desk since.
  const documentRows: Prisma.PatientDocumentCreateManyInput[] = [];
  const pdfFor = (title: string, name: string, at: Date, body: string[]) => {
    const data = demoPdf([
      title,
      "Document fictif - environnement de démonstration de l'Institut Rafaël",
      `Patient : ${name}`,
      `Date : ${at.toLocaleDateString("fr-FR")}`,
      "",
      ...body,
    ]);
    return { data, size: data.byteLength };
  };
  const statusOf = new Map(pathwayRows.map((p) => [p.patientId, p.status]));
  let documentSeq = 0;
  let missingInitialFiles = 0;
  for (const referral of referralRows) {
    if (referral.status !== "ACCEPTEE" || !referral.patientId) continue;
    if (statusOf.get(referral.patientId) === "HDJ_A_PLANIFIER" && missingInitialFiles < 2) {
      missingInitialFiles++;
      continue;
    }
    const name = `${referral.firstName} ${referral.lastName}`;
    const received = atMinutes(
      skipWeekend(new Date(new Date(referral.createdAt!).getTime() + rng2.int(1, 4) * DAY)),
      10 * 60,
    );
    // A request registered a few days ago may have its file received this morning.
    const at = received < now ? received : new Date(now.getTime() - 2 * HOUR);
    documentRows.push({
      id: `doc_${pad(++documentSeq, 3)}`,
      patientId: referral.patientId,
      kind: "DOSSIER_INITIAL",
      title: `Dossier d'adressage - ${referral.referrerName}`,
      fileName: `dossier-initial-${pad(documentSeq, 3)}.pdf`,
      mimeType: "application/pdf",
      ...pdfFor("Dossier initial d'adressage", name, at, [
        `Adressé par : ${referral.referrerName}`,
        "Motif : accompagnement en soins de support pendant les traitements.",
        "Antécédents, traitements en cours et derniers comptes rendus joints.",
      ]),
      uploadedById: referral.createdById,
      createdAt: at,
    });
  }
  for (const pathway of pathwayRows) {
    if (pathway.status !== "EN_COURS" || !rng2.chance(0.35)) continue;
    const patient = [...patientRows, ...newPatientRows].find((p) => p.id === pathway.patientId);
    if (!patient) continue;
    const at = new Date(now.getTime() - rng2.int(5, 60) * DAY);
    at.setHours(9, 30, 0, 0);
    const biology = rng2.chance(0.6);
    documentRows.push({
      id: `doc_${pad(++documentSeq, 3)}`,
      patientId: pathway.patientId,
      kind: biology ? "BILAN_BIOLOGIQUE" : "COMPTE_RENDU_EXTERNE",
      title: biology ? "Bilan sanguin du laboratoire" : "Compte rendu de l'oncologue référent",
      fileName: `${biology ? "bilan-biologique" : "compte-rendu"}-${pad(documentSeq, 3)}.pdf`,
      mimeType: "application/pdf",
      ...pdfFor(
        biology ? "Bilan biologique" : "Compte rendu de consultation d'oncologie",
        `${patient.firstName} ${patient.lastName}`,
        at,
        biology
          ? ["Numération formule sanguine, ionogramme, albumine : valeurs fictives."]
          : ["Poursuite du traitement selon le protocole ; soins de support recommandés."],
      ),
      uploadedById: rng2.pick(SECRETARIES).id,
      createdAt: at,
    });
  }

  // ── Phase 12: patient accounts, messages, multidisciplinary meetings ────────
  const accountRows: Prisma.UserCreateManyInput[] = [];
  const messageRows: Prisma.MessageCreateManyInput[] = [];
  const readRows: Prisma.MessageReadCreateManyInput[] = [];
  let messageSeq = 0;
  const dayAt = (daysAgo: number, minutes: number) =>
    atMinutes(new Date(today.getTime() - daysAgo * DAY), minutes);
  const addMessage = (patientId: string, authorId: string, createdAt: Date, body: string) => {
    messageRows.push({ id: `msg_${pad(++messageSeq, 3)}`, patientId, authorId, body, createdAt });
    return createdAt;
  };
  const read = (userId: string, patientId: string, lastReadAt: Date) =>
    readRows.push({ userId, patientId, lastReadAt });

  // The demo patient's thread: two messages await the care team.
  const demoReplyAt = addMessage(
    DEMO_PATIENT.id,
    DEMO_PATIENT.userId,
    dayAt(10, 18 * 60 + 20),
    "Bonjour, depuis la dernière séance je suis plus fatiguée le soir. Est-ce normal ?",
  );
  addMessage(
    DEMO_PATIENT.id,
    DOCTORS[0].id,
    dayAt(9, 9 * 60 + 10),
    "Bonjour Madame Durand, c'est fréquent pendant cette phase du traitement. Pensez à fractionner vos activités ; nous en reparlerons à la prochaine consultation.",
  );
  const demoThanksAt = addMessage(
    DEMO_PATIENT.id,
    DEMO_PATIENT.userId,
    dayAt(9, 12 * 60 + 5),
    "Merci beaucoup, je vais essayer.",
  );
  const demoCoordinationAt = addMessage(
    DEMO_PATIENT.id,
    COORDINATORS[0].id,
    dayAt(3, 11 * 60 + 40),
    "Bonjour, pensez à remplir le questionnaire de qualité de vie envoyé lors de votre bilan : il nous aide à adapter votre parcours.",
  );
  const demoLastAt = addMessage(
    DEMO_PATIENT.id,
    DEMO_PATIENT.userId,
    dayAt(1, 19 * 60 + 5),
    "Bonjour, puis-je venir accompagnée de mon conjoint à ma prochaine consultation ?",
  );
  read(DEMO_PATIENT.userId, DEMO_PATIENT.id, demoLastAt);
  read(DOCTORS[0].id, DEMO_PATIENT.id, new Date(demoThanksAt.getTime() + HOUR));
  read(COORDINATORS[0].id, DEMO_PATIENT.id, demoCoordinationAt);
  void demoReplyAt;

  // A few other followed patients have an account and write to their team.
  const followed = pathwayRows.filter(
    (p) => p.status === "EN_COURS" && p.patientId !== DEMO_PATIENT.id,
  );
  const allPatients = [...patientRows, ...newPatientRows];
  for (const pathway of rng2.sample(followed, 4)) {
    const found = allPatients.find((p) => p.id === pathway.patientId)!;
    const patient = { ...found, id: pathway.patientId };
    const userId = `usr_pat_${pathway.patientId.slice(4)}`;
    accountRows.push({
      id: userId,
      email: patient.email,
      name: `${patient.firstName} ${patient.lastName}`,
      role: "PATIENT",
      patientId: patient.id,
      passwordHash,
      createdAt: new Date(pathway.startedAt!),
    });
    const askedAt = addMessage(
      patient.id,
      userId,
      dayAt(rng2.int(1, 12), rng2.int(8 * 60, 20 * 60)),
      rng2.pick(PATIENT_MESSAGES),
    );
    const team = [...(careTeam.get(patient.id) ?? [])];
    if (team.length > 0 && rng2.chance(0.6)) {
      const soignantId = rng2.pick(team);
      const repliedAt = new Date(askedAt.getTime() + rng2.int(3, 26) * HOUR);
      if (repliedAt < now) {
        addMessage(patient.id, soignantId, repliedAt, rng2.pick(STAFF_REPLIES));
        read(soignantId, patient.id, repliedAt);
        read(userId, patient.id, repliedAt);
        const thanksAt = new Date(repliedAt.getTime() + rng2.int(1, 8) * HOUR);
        if (thanksAt < now && rng2.chance(0.5)) addMessage(patient.id, userId, thanksAt, THANKS);
      }
    }
  }

  // Weekly meetings: three past ones with decisions, and the next agenda.
  const sharing = new Set(charterRows.filter((c) => c.sharingConsent).map((c) => c.patientId));
  const presentable = followed.filter((p) => sharing.has(p.patientId));
  const nextMeeting = upcomingRctDate(now);
  const meetingRows: Prisma.RctMeetingCreateManyInput[] = [];
  const rctRows: Prisma.RctItemCreateManyInput[] = [];
  const proposerOf = (patientId: string) => {
    const team = [...(careTeam.get(patientId) ?? [])];
    return team.length > 0 ? rng2.pick(team) : COORDINATORS[0].id;
  };
  for (const weeksAgo of [3, 2, 1, 0]) {
    const date = new Date(nextMeeting.getTime() - weeksAgo * 7 * DAY);
    const meetingId = `rct_${pad(4 - weeksAgo, 2)}`;
    const past = weeksAgo > 0;
    meetingRows.push({ id: meetingId, date, status: past ? "TENUE" : "PREVUE", createdAt: date });
    const patients = rng2.sample(presentable, past ? rng2.int(2, 3) : 2);
    // The next agenda includes a patient of the demo soignant when possible.
    if (!past) {
      const own = presentable.find(
        (p) => careTeam.get(p.patientId)?.has(DOCTORS[0].id) && !patients.includes(p),
      );
      if (own) patients[0] = own;
    }
    for (const [n, pathway] of patients.entries()) {
      const reasonIndex = rng2.int(0, RCT_REASONS.length - 1);
      rctRows.push({
        meetingId,
        patientId: pathway.patientId,
        proposedById: proposerOf(pathway.patientId),
        reason: RCT_REASONS[reasonIndex],
        decision: past ? RCT_DECISIONS[reasonIndex] : null,
        decidedAt: past ? new Date(date.getTime() + (30 + n * 15) * MINUTE) : null,
        decidedById: past ? COORDINATORS[0].id : null,
        createdAt: new Date(date.getTime() - rng2.int(1, 5) * DAY),
      });
    }
  }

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
  await db.patient.createMany({ data: newPatientRows });
  await db.appointment.createMany({ data: appointments });
  await db.consultationNote.createMany({ data: notes });
  await db.measure.createMany({ data: measures });
  await db.referral.createMany({ data: referralRows });
  await db.pathway.createMany({ data: pathwayRows });
  await db.pathwayObjective.createMany({ data: objectiveRows });
  await db.pathwayCare.createMany({ data: careRows });
  await db.review.createMany({ data: reviewRows });
  await db.absenceCheck.createMany({ data: absenceRows });
  await db.recallEntry.createMany({ data: recallRows });
  await db.recallAttempt.createMany({ data: attemptRows });
  await db.patientDocument.createMany({ data: documentRows });
  await db.user.createMany({ data: accountRows });
  await db.message.createMany({ data: messageRows });
  await db.messageRead.createMany({ data: readRows });
  await db.rctMeeting.createMany({ data: meetingRows });
  await db.rctItem.createMany({ data: rctRows });
  await db.questionnaireAssignment.createMany({ data: assignments });
  await db.response.createMany({ data: responses });
  await db.answer.createMany({ data: answers });
  await db.careTeamMember.createMany({ data: careTeamRows });
  await db.charter.createMany({ data: charterRows });

  const todayAppointments = appointments.filter(
    (a) => a.startsAt >= today && a.startsAt < tomorrow,
  );
  return {
    users:
      DOCTORS.length +
      OTHER_SOIGNANTS.length +
      COORDINATORS.length +
      SECRETARIES.length +
      1 +
      accountRows.length,
    patients: patientRows.length + newPatientRows.length,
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
    referrals: referralRows.length,
    pathways: pathwayRows.length,
    reviews: reviewRows.length,
    absenceChecks: absenceRows.length,
    recalls: recallRows.length,
    documents: documentRows.length,
    messages: messageRows.length,
    rctItems: rctRows.length,
  };
}

/** Empties every table (used by `npm run demo:reset`). */
export async function truncateAll(db: PrismaClient): Promise<void> {
  await db.$executeRawUnsafe(`
    TRUNCATE TABLE
      "RctItem", "RctMeeting", "MessageRead", "Message",
      "PatientDocument", "RecallAttempt", "RecallEntry", "AbsenceCheck",
      "Review", "PathwayCare", "PathwayObjective", "Pathway", "Referral",
      "CareTeamMember", "Charter",
      "Answer", "Response", "QuestionnaireAssignment", "Question", "Questionnaire",
      "ConsultationNote", "Measure", "Appointment", "AuditLog", "FaqItem", "FaqCategory",
      "User", "Patient"
    RESTART IDENTITY CASCADE
  `);
}
