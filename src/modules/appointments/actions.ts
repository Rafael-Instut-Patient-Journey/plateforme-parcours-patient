"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { toActionError, type ActionResult } from "@/lib/errors";
import { requireRole } from "@/modules/auth/session";
import {
  callNextPatient,
  callPatient,
  cancelAppointment,
  checkIn,
  createAppointment,
  finishConsultation,
  markNoShow,
  reassignDoctor,
  undoCheckIn,
} from "./service";

const id = z.string().min(1).max(64);

async function run(
  roles: Parameters<typeof requireRole>,
  work: (user: Awaited<ReturnType<typeof requireRole>>) => Promise<unknown>,
  message: string,
): Promise<ActionResult> {
  const user = await requireRole(...roles);
  try {
    await work(user);
    refresh();
    return { ok: true, message };
  } catch (error) {
    if (error instanceof z.ZodError) return { ok: false, error: "Données invalides." };
    return toActionError(error);
  }
}

export async function checkInAction(appointmentId: string) {
  return run(
    ["SECRETARIAT"],
    (user) => checkIn(user, id.parse(appointmentId)),
    "Arrivée enregistrée : le patient est en salle d'attente.",
  );
}

export async function undoCheckInAction(appointmentId: string) {
  return run(
    ["SECRETARIAT"],
    (user) => undoCheckIn(user, id.parse(appointmentId)),
    "Arrivée annulée.",
  );
}

export async function markNoShowAction(appointmentId: string) {
  return run(
    ["SECRETARIAT", "COORDINATION", "SOIGNANT"],
    (user) => markNoShow(user, id.parse(appointmentId)),
    "Rendez-vous marqué absent.",
  );
}

export async function cancelAppointmentAction(appointmentId: string) {
  return run(
    ["SECRETARIAT"],
    (user) => cancelAppointment(user, id.parse(appointmentId)),
    "Rendez-vous annulé.",
  );
}

export async function callPatientAction(appointmentId: string) {
  return run(
    ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
    (user) => callPatient(user, id.parse(appointmentId)),
    "Patient appelé : consultation en cours.",
  );
}

export async function finishConsultationAction(appointmentId: string) {
  return run(
    ["SOIGNANT", "COORDINATION", "SECRETARIAT"],
    (user) => finishConsultation(user, id.parse(appointmentId)),
    "Consultation terminée.",
  );
}

export async function reassignDoctorAction(appointmentId: string, doctorId: string) {
  return run(
    ["SECRETARIAT"],
    (user) => reassignDoctor(user, id.parse(appointmentId), id.parse(doctorId)),
    "Soignant réaffecté.",
  );
}

export async function createAppointmentAction(input: unknown): Promise<ActionResult> {
  return run(
    ["COORDINATION", "SECRETARIAT", "SOIGNANT"],
    (user) => createAppointment(user, input),
    "Rendez-vous créé.",
  );
}

export async function callNextPatientAction(): Promise<
  ActionResult<{ patientId: string; patientName: string }>
> {
  const user = await requireRole("SOIGNANT", "COORDINATION");
  try {
    const next = await callNextPatient(user);
    return {
      ok: true,
      data: { patientId: next.patientId, patientName: next.patientName },
      message: `Consultation démarrée avec ${next.patientName}.`,
    };
  } catch (error) {
    return toActionError(error);
  }
}
