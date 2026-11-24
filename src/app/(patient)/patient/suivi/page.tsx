import { permanentRedirect } from "next/navigation";

/** "Mon suivi" is now part of "Mon parcours". */
export default function PatientFollowUpPage() {
  permanentRedirect("/patient/parcours");
}
