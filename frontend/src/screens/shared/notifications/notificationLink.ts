import type { Role } from "../../../api/identity_access";
import type { Notification } from "../../../api/notifications";
import { paths } from "@/lib/paths";

const STAFF_ROLES: Role[] = ["professional", "coordinator"];

/** Where a notification leads: the page where the person can act on it, if there is one. */
export function notificationLink(notification: Notification, role: Role): string | null {
  const staff = STAFF_ROLES.includes(role);
  switch (notification.template) {
    case "missed_appointment":
      if (staff && notification.subject_id) return paths.pro.patientPart(notification.subject_id, "rendez-vous");
      return role === "patient" ? paths.patient.messages : null;
    case "message_received":
      if (staff && notification.subject_id) return paths.pro.patientPart(notification.subject_id, "messages");
      return role === "patient" ? paths.patient.messages : null;
    case "file_shared":
      if (staff && notification.subject_id) return paths.pro.patient(notification.subject_id);
      return role === "patient" ? paths.patient.messages : null;
    case "task_assigned":
      return role === "patient" ? null : paths.tasks;
    case "meeting_invited":
    case "meeting_moved":
    case "meeting_cancelled":
    case "meeting_room_withdrawn":
      if (role === "secretary") return paths.reception.meetings;
      return staff ? paths.pro.meetings : null;
    case "session_to_rate":
      return role === "patient" ? paths.patient.appointments : null;
    default:
      if (role === "patient") return paths.patient.appointments;
      return staff ? paths.pro.schedule : null;
  }
}
