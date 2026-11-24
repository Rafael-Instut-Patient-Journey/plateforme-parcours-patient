import { StaffShell } from "@/components/shell/staff-shell";
import { requireRole } from "@/modules/auth/session";

export default async function DoctorLayout({ children }: LayoutProps<"/soignant">) {
  const user = await requireRole("SOIGNANT");
  return (
    <StaffShell area="soignant" user={user}>
      {children}
    </StaffShell>
  );
}
