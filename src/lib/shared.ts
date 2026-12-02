import { createSharedClient } from "@/lib/supabase/server";
import type { Appointment, PatientInfo } from "@/lib/types";

/**
 * Les cinq fonctions partagées que NOUS NE POSSÉDONS PAS.
 *
 * Elles appartiennent à Agenda, à Soins et au binôme d'intégration. Ici nous
 * ne faisons que les appeler : si une signature change, c'est ce fichier
 * qu'on adapte, et rien d'autre.
 *
 * Elles répondent aujourd'hui par des bouchons (0002_fonctions_partagees.sql).
 * Le jour où les autres équipes livrent, ce code ne bouge pas.
 */

export async function patientInfo(
  patientId: string,
): Promise<PatientInfo | null> {
  const supabase = await createSharedClient();
  const { data } = await supabase.rpc("patient_info", { p_patient: patientId });
  return (data as PatientInfo | null) ?? null;
}

export async function appointmentsForPatient(
  patientId: string,
): Promise<Appointment[]> {
  const supabase = await createSharedClient();
  const { data } = await supabase.rpc("appointments_for_patient", {
    p_patient: patientId,
  });
  return (data as Appointment[] | null) ?? [];
}

export async function pathwaySummary(
  patientId: string,
): Promise<Record<string, unknown> | null> {
  const supabase = await createSharedClient();
  const { data } = await supabase.rpc("pathway_summary", {
    p_patient: patientId,
  });
  return (data as Record<string, unknown> | null) ?? null;
}

export async function isInCareTeam(
  professionalId: string,
  patientId: string,
): Promise<boolean> {
  const supabase = await createSharedClient();
  const { data } = await supabase.rpc("is_in_care_team", {
    p_professional: professionalId,
    p_patient: patientId,
  });
  return data === true;
}

export async function sendNotification(
  recipientId: string,
  kind: string,
  payload: Record<string, unknown> = {},
): Promise<void> {
  const supabase = await createSharedClient();
  await supabase.rpc("send_notification", {
    p_recipient: recipientId,
    p_kind: kind,
    p_payload: payload,
  });
}
