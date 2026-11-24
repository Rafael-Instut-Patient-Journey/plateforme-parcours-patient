import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { AppointmentStatus } from "@/generated/prisma/enums";
import { combineDateTime, dayRange } from "@/lib/dates";
import { db } from "@/lib/db";
import { BusinessError, ConflictError, NotFoundError } from "@/lib/errors";
import { AccessDeniedError } from "@/modules/auth/errors";
import { assertCan, ownPatientId } from "@/modules/auth/guards";
import { isPractitioner } from "@/modules/auth/service";
import { isPractitionerRole } from "@/modules/auth/roles";
import type { CurrentUser } from "@/modules/auth/types";
import { ensureCareTeamMember } from "@/modules/care-team/queries";
import { patientSummarySelect } from "@/modules/patients/selects";
import { assertPatientInScope } from "@/modules/patients/service";
import { appointmentInputSchema } from "./schemas";
import { appointmentScope, visitActionScope } from "./scope";
import {
  InvalidTransitionError,
  TRANSITION_ERRORS,
  applyVisitEvent,
  type VisitEvent,
} from "./visit-state";

const appointmentSelect = {
  id: true,
  startsAt: true,
  motive: true,
  status: true,
  arrivedAt: true,
  calledAt: true,
  startedAt: true,
  endedAt: true,
  patient: { select: patientSummarySelect },
  doctor: { select: { id: true, name: true } },
} as const;

export type AppointmentItem = Prisma.AppointmentGetPayload<{ select: typeof appointmentSelect }>;

export async function listDayAppointments(
  user: CurrentUser,
  range: { start: Date; end: Date },
  filters: { doctorId?: string } = {},
): Promise<AppointmentItem[]> {
  assertCan(user, "appointments:read");
  return db.appointment.findMany({
    where: {
      AND: [
        appointmentScope(user),
        { startsAt: { gte: range.start, lt: range.end } },
        filters.doctorId ? { doctorId: filters.doctorId } : {},
      ],
    },
    select: appointmentSelect,
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
  });
}

/** Appointments of one patient (staff: patient must be within scope). */
export async function listPatientAppointments(
  user: CurrentUser,
  patientId: string,
): Promise<AppointmentItem[]> {
  assertCan(user, "appointments:read");
  if (user.role === "PATIENT") {
    if (ownPatientId(user) !== patientId) throw new AccessDeniedError();
  } else {
    await assertPatientInScope(user, patientId);
  }
  // A doctor sees every visit of their patient (care continuity), not only their own.
  return db.appointment.findMany({
    where: { patientId },
    select: appointmentSelect,
    orderBy: { startsAt: "desc" },
  });
}

export async function createAppointment(user: CurrentUser, raw: unknown): Promise<{ id: string }> {
  assertCan(user, "appointments:manage");
  const input = appointmentInputSchema.parse(raw);
  const startsAt = combineDateTime(input.date, input.time);
  if (!startsAt) throw new BusinessError("Date ou heure invalide");

  await assertPatientInScope(user, input.patientId, { active: true });
  if (!(await isPractitioner(input.doctorId))) throw new BusinessError("Soignant introuvable");

  const created = await db.appointment.create({
    data: {
      patientId: input.patientId,
      doctorId: input.doctorId,
      startsAt,
      motive: input.motive,
    },
    select: { id: true },
  });
  // A soignant who receives the patient joins their care team (PLAN.md §14.2).
  await ensureCareTeamMember(input.patientId, input.doctorId, user.id);
  return created;
}

/**
 * Applies a visit event with optimistic locking: the update only succeeds if
 * the status did not change since it was read (two windows calling the same
 * patient during the demo get a clear message instead of a double call).
 */
async function transition(
  where: Prisma.AppointmentWhereInput,
  event: VisitEvent,
  extraData: Prisma.AppointmentUncheckedUpdateManyInput = {},
): Promise<{ id: string; status: AppointmentStatus }> {
  const appointment = await db.appointment.findFirst({
    where,
    select: { id: true, status: true },
  });
  if (!appointment) throw new NotFoundError("Rendez-vous introuvable");

  let patch;
  try {
    patch = applyVisitEvent(appointment.status, event, new Date());
  } catch (error) {
    if (error instanceof InvalidTransitionError) throw new ConflictError(TRANSITION_ERRORS[event]);
    throw error;
  }
  const result = await db.appointment.updateMany({
    where: { id: appointment.id, status: appointment.status },
    data: { ...patch, ...extraData },
  });
  if (result.count !== 1) throw new ConflictError(TRANSITION_ERRORS[event]);
  return { id: appointment.id, status: patch.status };
}

export async function checkIn(user: CurrentUser, appointmentId: string) {
  assertCan(user, "appointments:check-in");
  return transition({ id: appointmentId }, "CHECK_IN");
}

export async function undoCheckIn(user: CurrentUser, appointmentId: string) {
  assertCan(user, "appointments:check-in");
  return transition({ id: appointmentId }, "UNDO_CHECK_IN");
}

export async function markNoShow(user: CurrentUser, appointmentId: string) {
  assertCan(user, "appointments:manage");
  return transition({ id: appointmentId }, "NO_SHOW");
}

export async function cancelAppointment(user: CurrentUser, appointmentId: string) {
  assertCan(user, "appointments:manage");
  return transition({ id: appointmentId }, "CANCEL");
}

/** A doctor sees one patient at a time: no call while a consultation is open. */
async function assertDoctorAvailable(appointmentId: string) {
  const target = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: { doctorId: true, doctor: { select: { name: true } } },
  });
  if (!target) return;
  const { start, end } = dayRange(null);
  const busy = await db.appointment.count({
    where: {
      doctorId: target.doctorId,
      status: "IN_CONSULTATION",
      startsAt: { gte: start, lt: end },
    },
  });
  if (busy > 0) {
    throw new ConflictError(
      `${target.doctor.name} a déjà une consultation en cours : terminez-la avant d'appeler le patient suivant.`,
    );
  }
}

/** A practitioner may only call their own patients; the secretariat may call anyone. */
export async function callPatient(user: CurrentUser, appointmentId: string) {
  assertCan(user, "visit:call");
  const where = { AND: [visitActionScope(user), { id: appointmentId }] };
  if ((await db.appointment.count({ where })) === 0) {
    throw new NotFoundError("Rendez-vous introuvable");
  }
  await assertDoctorAvailable(appointmentId);
  return transition(where, "CALL");
}

/** Calls the doctor's longest-waiting patient of the day. */
export async function callNextPatient(user: CurrentUser) {
  assertCan(user, "visit:call");
  if (!isPractitionerRole(user.role)) throw new AccessDeniedError();
  const { start, end } = dayRange(null);
  const next = await db.appointment.findFirst({
    where: { doctorId: user.id, status: "ARRIVED", startsAt: { gte: start, lt: end } },
    orderBy: [{ arrivedAt: "asc" }, { id: "asc" }],
    select: { id: true, patient: { select: patientSummarySelect } },
  });
  if (!next) throw new BusinessError("Aucun patient ne vous attend pour le moment.");
  await callPatient(user, next.id);
  return {
    appointmentId: next.id,
    patientId: next.patient.id,
    patientName: `${next.patient.firstName} ${next.patient.lastName}`,
  };
}

export async function finishConsultation(user: CurrentUser, appointmentId: string) {
  assertCan(user, "visit:finish");
  return transition({ AND: [visitActionScope(user), { id: appointmentId }] }, "FINISH");
}

/** Reassigns a waiting (or upcoming) visit to another doctor. */
export async function reassignDoctor(user: CurrentUser, appointmentId: string, doctorId: string) {
  assertCan(user, "waiting-room:manage");
  if (!(await isPractitioner(doctorId))) throw new BusinessError("Soignant introuvable");
  const result = await db.appointment.updateMany({
    where: { id: appointmentId, status: { in: ["SCHEDULED", "ARRIVED"] } },
    data: { doctorId },
  });
  if (result.count !== 1) {
    throw new ConflictError("Ce rendez-vous ne peut plus être réaffecté.");
  }
}

const visitSelect = {
  id: true,
  startsAt: true,
  motive: true,
  status: true,
  arrivedAt: true,
  calledAt: true,
  startedAt: true,
  endedAt: true,
  doctorId: true,
  patient: { select: patientSummarySelect },
  doctor: { select: { id: true, name: true } },
} as const;

export type VisitRow = Prisma.AppointmentGetPayload<{ select: typeof visitSelect }>;

/**
 * Today's visits in the building (waiting, in consultation, finished), for the
 * waiting-room module. The waiting room is shared: every staff member sees it.
 */
export async function listVisitsForDay(
  user: CurrentUser,
  range: { start: Date; end: Date },
): Promise<VisitRow[]> {
  assertCan(user, "waiting-room:read");
  return db.appointment.findMany({
    where: {
      startsAt: { gte: range.start, lt: range.end },
      status: { in: ["ARRIVED", "IN_CONSULTATION", "DONE"] },
    },
    select: visitSelect,
    orderBy: [{ arrivedAt: "asc" }, { id: "asc" }],
  });
}
