import type { Metadata } from "next";
import Link from "next/link";
import { Download, ScrollText } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { AUDIT_ACTION_KEYS, AUDIT_ACTIONS, isAuditAction } from "@/modules/audit/labels";
import { listAuditLog, type AuditEntry } from "@/modules/audit/service";
import { listUsers } from "@/modules/auth/accounts";
import { ROLE_LABELS } from "@/modules/auth/roles";
import { requireRole } from "@/modules/auth/session";
import { patientFullName } from "@/modules/patients/selects";
import { listPatientSummaries } from "@/modules/patients/service";

export const metadata: Metadata = { title: "Journal d'audit" };

const PAGE_SIZE = 100;

export default async function AuditLogPage({ searchParams }: PageProps<"/secretariat/journal">) {
  const user = await requireRole("SECRETARIAT");
  const { action: rawAction } = await searchParams;
  const action = isAuditAction(rawAction) ? rawAction : undefined;
  const { total, entries } = await listAuditLog(user, { action, take: PAGE_SIZE });

  const patientIds = [
    ...new Set(
      entries.filter((e) => e.entityType === "Patient" && e.entityId).map((e) => e.entityId!),
    ),
  ];
  const [patients, accounts] = await Promise.all([
    listPatientSummaries(user, patientIds),
    listUsers(user),
  ]);
  const patientNames = new Map(patients.map((p) => [p.id, patientFullName(p)]));
  const accountNames = new Map(accounts.map((a) => [a.id, a.name]));

  function target(entry: AuditEntry) {
    if (entry.entityType === "Patient") {
      if (!entry.entityId) return <span className="text-muted-foreground">Liste des patients</span>;
      return (
        <Link href={`/secretariat/patients/${entry.entityId}`} className="hover:underline">
          {patientNames.get(entry.entityId) ?? "Dossier patient"}
        </Link>
      );
    }
    if (entry.entityType === "User" && entry.action === "USER_CREATE" && entry.entityId) {
      return accountNames.get(entry.entityId) ?? "Compte utilisateur";
    }
    const OTHER_TARGETS: Record<string, string> = {
      Research: "Export anonymisé",
      Questionnaire: "Questionnaire",
      Faq: "FAQ",
      Referral: "Demande d'entrée",
    };
    if (OTHER_TARGETS[entry.entityType]) {
      return <span className="text-muted-foreground">{OTHER_TARGETS[entry.entityType]}</span>;
    }
    return <span className="text-muted-foreground">—</span>;
  }

  return (
    <>
      <PageHeader
        title="Journal d'audit"
        description="Connexions, consultations de dossiers, modifications sensibles et exports. Le journal est en lecture seule."
        actions={
          <Button asChild variant="outline">
            <a href="/api/audit/export" download>
              <Download aria-hidden />
              Exporter (CSV)
            </a>
          </Button>
        }
      />

      <form
        action="/secretariat/journal"
        className="mb-4 flex flex-wrap items-end gap-2"
        aria-label="Filtrer le journal"
      >
        <div className="space-y-1.5">
          <label htmlFor="audit-action" className="text-sm font-medium">
            Type d&apos;action
          </label>
          <select
            id="audit-action"
            name="action"
            defaultValue={action ?? ""}
            className="border-input bg-card focus-visible:border-ring focus-visible:ring-ring/50 block h-9 w-full min-w-72 rounded-md border px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px]"
          >
            <option value="">Toutes les actions</option>
            {AUDIT_ACTION_KEYS.map((key) => (
              <option key={key} value={key}>
                {AUDIT_ACTIONS[key]}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit" variant="secondary">
          Filtrer
        </Button>
        {action ? (
          <Button asChild variant="ghost">
            <Link href="/secretariat/journal">Effacer le filtre</Link>
          </Button>
        ) : null}
      </form>

      {entries.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="Aucune entrée"
          description={
            action
              ? "Aucune action de ce type n'a encore été enregistrée."
              : "Les connexions et consultations de dossiers apparaîtront ici."
          }
        />
      ) : (
        <>
          <p className="text-muted-foreground mb-2 text-sm" aria-live="polite">
            {total > entries.length
              ? `${entries.length} entrées les plus récentes sur ${total}.`
              : `${total} ${total > 1 ? "entrées" : "entrée"}.`}
          </p>
          <div className="bg-card overflow-x-auto rounded-xl border">
            <Table>
              <caption className="sr-only">
                Journal d&apos;audit, du plus récent au plus ancien
              </caption>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Utilisateur</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Élément</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="text-muted-foreground whitespace-nowrap tabular-nums">
                      {formatDateTime(entry.createdAt)}
                    </TableCell>
                    <TableCell>
                      <span className="font-medium">{entry.user.name}</span>{" "}
                      <Badge variant="outline" className="ml-1 rounded-md">
                        {ROLE_LABELS[entry.user.role]}
                      </Badge>
                    </TableCell>
                    <TableCell>{AUDIT_ACTIONS[entry.action]}</TableCell>
                    <TableCell>{target(entry)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </>
  );
}
