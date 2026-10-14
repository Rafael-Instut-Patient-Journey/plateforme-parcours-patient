import Link from "next/link";
import { History } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateTime } from "@/lib/format";
import { AUDIT_ACTIONS } from "@/modules/audit/labels";
import type { AuditEntry } from "@/modules/audit/service";
import { ROLE_LABELS } from "@/modules/auth/roles";

/** Who opened or changed this file recently (traceability made visible, PLAN.md §11). */
export function PatientAccessHistory({ entries }: { entries: AuditEntry[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Historique des accès</CardTitle>
        <CardDescription>Chaque consultation du dossier est tracée.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {entries.length === 0 ? (
          <EmptyState compact icon={History} title="Aucun accès enregistré" />
        ) : (
          <ol className="space-y-2.5 text-sm">
            {entries.map((entry) => (
              <li key={entry.id}>
                <p className="font-medium">
                  {entry.user.name}{" "}
                  <span className="text-muted-foreground font-normal">
                    · {ROLE_LABELS[entry.user.role]}
                  </span>
                </p>
                <p className="text-muted-foreground text-xs">
                  {AUDIT_ACTIONS[entry.action]} · {formatDateTime(entry.createdAt)}
                </p>
              </li>
            ))}
          </ol>
        )}
        <Link
          href="/secretariat/journal"
          className="text-primary text-sm font-medium hover:underline"
        >
          Voir le journal complet
        </Link>
      </CardContent>
    </Card>
  );
}
