import { StaffShell } from "@/components/shell/staff-shell";
import { requireRole } from "@/modules/auth/session";

export default async function SecretariatLayout({ children }: LayoutProps<"/secretariat">) {
  const user = await requireRole("SECRETARIAT");
  return (
    <StaffShell area="secretariat" user={user}>
      {children}
    </StaffShell>
  );
}
