import { PatientShell } from "@/components/shell/patient-shell";
import { requireRole } from "@/modules/auth/session";

export default async function PatientLayout({ children }: LayoutProps<"/patient">) {
  const user = await requireRole("PATIENT");
  return <PatientShell user={user}>{children}</PatientShell>;
}
