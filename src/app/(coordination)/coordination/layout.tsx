import { StaffShell } from "@/components/shell/staff-shell";
import { requireRole } from "@/modules/auth/session";

export default async function CoordinationLayout({ children }: LayoutProps<"/coordination">) {
  const user = await requireRole("COORDINATION");
  return (
    <StaffShell area="coordination" user={user}>
      {children}
    </StaffShell>
  );
}
