import { withApiUser } from "@/lib/api";
import { csvResponse, toCsv } from "@/lib/csv";
import { toDateParam } from "@/lib/dates";
import { formatDateTime } from "@/lib/format";
import { AUDIT_ACTIONS } from "@/modules/audit/labels";
import { exportAuditLog } from "@/modules/audit/service";
import { ROLE_LABELS } from "@/modules/auth/roles";

export const dynamic = "force-dynamic";

/** Full audit log as CSV (secretariat only; the export is itself audited). */
export async function GET() {
  return withApiUser("audit:read", async (user) => {
    const entries = await exportAuditLog(user);
    const csv = toCsv(
      ["Date", "Utilisateur", "Profil", "Action", "Type d'élément", "Identifiant de l'élément"],
      entries.map((entry) => [
        formatDateTime(entry.createdAt),
        entry.user.name,
        ROLE_LABELS[entry.user.role],
        AUDIT_ACTIONS[entry.action],
        entry.entityType,
        entry.entityId,
      ]),
    );
    return csvResponse(`journal-audit-${toDateParam(new Date())}.csv`, csv);
  });
}
