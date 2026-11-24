import Link from "next/link";
import { Mail, PhoneCall, PhoneOff } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { InstituteBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { formatDateTime, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  PRIORITY_LABELS,
  RECALL_CHANNEL_LABELS,
  RECALL_OUTCOME_LABELS,
  RECALL_REASON_LABELS,
  type PriorityLevel,
} from "@/modules/follow-up/labels";
import type { RecallView } from "@/modules/follow-up/service";
import { AttemptDialog, ResolveRecallDialog } from "./recall-controls";

const PRIORITY_STYLES: Record<PriorityLevel, string> = {
  HAUTE: "bg-destructive/10 text-destructive",
  MOYENNE: "bg-warning-soft text-warning",
  BASSE: "bg-muted text-muted-foreground",
};

/** The recall list, highest priority first, with the reasons of each priority. */
export function RecallsBoard({
  basePath,
  status,
  recalls,
  counts,
}: {
  basePath: string;
  status: "OUVERT" | "RESOLU";
  recalls: RecallView[];
  counts: { open: number };
}) {
  return (
    <div className="space-y-4">
      <nav aria-label="Statut" className="bg-muted flex w-fit rounded-lg p-1 text-sm">
        {(
          [
            ["OUVERT", `À rappeler (${counts.open})`, `${basePath}/rappels`],
            ["RESOLU", "Clos récemment", `${basePath}/rappels?statut=clos`],
          ] as const
        ).map(([value, label, href]) => (
          <Link
            key={value}
            href={href}
            aria-current={status === value ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium",
              status === value
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {label}
          </Link>
        ))}
      </nav>
      {recalls.length === 0 ? (
        <EmptyState
          icon={PhoneOff}
          title={status === "OUVERT" ? "Personne à rappeler" : "Aucun rappel clos récemment"}
        />
      ) : (
        <ul className="space-y-3">
          {recalls.map((r) => {
            const name = `${r.patient.firstName} ${r.patient.lastName}`;
            return (
              <li key={r.id} className="bg-card rounded-xl border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="flex flex-wrap items-center gap-2">
                      {status === "OUVERT" ? (
                        <Badge
                          variant="secondary"
                          className={cn("rounded-md", PRIORITY_STYLES[r.priority.level])}
                        >
                          {PRIORITY_LABELS[r.priority.level]}
                        </Badge>
                      ) : null}
                      <Link
                        href={`${basePath}/patients/${r.patient.id}`}
                        className="font-medium hover:underline"
                      >
                        {name}
                      </Link>
                      <InstituteBadge institute={r.patient.institute} />
                      <Badge variant="outline" className="rounded-md">
                        {RECALL_REASON_LABELS[r.reason]}
                      </Badge>
                    </p>
                    <p className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
                      <span className="inline-flex items-center gap-1">
                        <PhoneCall className="size-3.5" aria-hidden />
                        {r.patient.phone}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="size-3.5" aria-hidden />
                        {r.patient.email}
                      </span>
                    </p>
                    {status === "OUVERT" && r.priority.reasons.length > 0 ? (
                      <p className="text-sm">{r.priority.reasons.join(" · ")}</p>
                    ) : null}
                    {r.note ? <p className="text-muted-foreground text-sm">{r.note}</p> : null}
                    {r.resolution ? (
                      <p className="text-sm">
                        Issue : {r.resolution}
                        {r.resolvedAt ? ` (le ${formatShortDate(r.resolvedAt)})` : ""}
                      </p>
                    ) : null}
                    {r.attempts.length > 0 ? (
                      <ol className="text-muted-foreground mt-1 space-y-0.5 text-xs">
                        {r.attempts.slice(0, 4).map((a) => (
                          <li key={a.id}>
                            {formatDateTime(a.at)} · {RECALL_CHANNEL_LABELS[a.channel]} ·{" "}
                            {RECALL_OUTCOME_LABELS[a.outcome]} · {a.by.name}
                            {a.note ? ` — ${a.note}` : ""}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="text-muted-foreground text-xs">
                        Ajouté le {formatShortDate(r.createdAt)} par {r.createdBy.name} · aucune
                        tentative pour le moment
                      </p>
                    )}
                  </div>
                  {status === "OUVERT" ? (
                    <div className="flex flex-wrap gap-2">
                      <AttemptDialog entryId={r.id} patientName={name} />
                      <ResolveRecallDialog entryId={r.id} patientName={name} />
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
