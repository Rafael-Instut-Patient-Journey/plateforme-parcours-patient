import { StaffShell } from "@/components/shell/staff-shell";
import { requireRole } from "@/modules/auth/session";

export default async function DoctorLayout({ children }: LayoutProps<"/medecin">) {
  const user = await requireRole("MEDECIN");
  return (
    <StaffShell area="medecin" user={user}>
      {children}
    </StaffShell>
  );
}
