import Link from "next/link";
import { Route } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { InstituteBadge, PathwayStatusBadge } from "@/components/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { isReviewDue } from "@/modules/pathways/rules";
import type { PathwayListItem } from "@/modules/pathways/service";

export function PathwaysTable({
  pathways,
  basePath,
  now = new Date(),
}: {
  pathways: PathwayListItem[];
  basePath: string;
  now?: Date;
}) {
  if (pathways.length === 0) {
    return <EmptyState icon={Route} title="Aucun parcours dans cette liste" />;
  }
  return (
    <div className="bg-card overflow-x-auto rounded-xl border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Patient</TableHead>
            <TableHead>Statut</TableHead>
            <TableHead>Début</TableHead>
            <TableHead>Prochain bilan</TableHead>
            <TableHead className="hidden lg:table-cell">Coordinatrice</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pathways.map((p) => {
            const due = p.status === "EN_COURS" && isReviewDue(p.nextReviewDueAt, now);
            return (
              <TableRow key={p.id}>
                <TableCell>
                  <span className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`${basePath}/patients/${p.patient.id}`}
                      className="font-medium hover:underline"
                    >
                      {p.patient.lastName.toUpperCase()} {p.patient.firstName}
                    </Link>
                    <InstituteBadge institute={p.patient.institute} />
                  </span>
                </TableCell>
                <TableCell>
                  <PathwayStatusBadge status={p.status} />
                </TableCell>
                <TableCell className="tabular-nums">
                  {p.startedAt
                    ? formatDate(p.startedAt)
                    : p.hdjAt
                      ? `HDJ le ${formatDate(p.hdjAt)}`
                      : "—"}
                </TableCell>
                <TableCell className={cn("tabular-nums", due && "text-warning font-medium")}>
                  {p.status === "EN_COURS" && p.nextReviewDueAt
                    ? `${formatDate(p.nextReviewDueAt)}${due ? " · à prévoir" : ""}`
                    : "—"}
                </TableCell>
                <TableCell className="text-muted-foreground hidden lg:table-cell">
                  {p.coordinator?.name ?? "—"}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
