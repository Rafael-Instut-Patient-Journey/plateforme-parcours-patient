import Link from "next/link";
import { AlertTriangle, Inbox } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { InstituteBadge, ReferralStatusBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import type { ReferralStatus } from "@/generated/prisma/enums";
import { ageFrom, formatBirthDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  REFERRAL_CHANNEL_LABELS,
  REFERRAL_NEED_LABELS,
  REFERRAL_STATUS_LABELS,
} from "@/modules/pathways/labels";
import type { ReferralView } from "@/modules/pathways/service";
import { ReferralDecision } from "./referral-decision";

const TABS: ReferralStatus[] = ["A_TRAITER", "EN_COMMISSION", "ACCEPTEE", "REFUSEE"];

/** Requests by status, with the decision controls on the open ones. */
export function ReferralsBoard({
  basePath,
  status,
  counts,
  referrals,
  coordinators,
}: {
  /** Space prefix, for the links to the patient files. */
  basePath: string;
  status: ReferralStatus;
  counts: Record<ReferralStatus, number>;
  referrals: ReferralView[];
  coordinators: { id: string; name: string }[];
}) {
  return (
    <div className="space-y-4">
      <nav
        aria-label="Statut des demandes"
        className="bg-muted flex w-fit flex-wrap rounded-lg p-1 text-sm"
      >
        {TABS.map((tab) => (
          <Link
            key={tab}
            href={`${basePath}/demandes?statut=${tab}`}
            aria-current={status === tab ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-1.5 font-medium",
              status === tab
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {REFERRAL_STATUS_LABELS[tab]} ({counts[tab]})
          </Link>
        ))}
      </nav>

      {referrals.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="Aucune demande"
          description="Rien à traiter dans cette liste."
        />
      ) : (
        <ul className="space-y-3">
          {referrals.map((r) => {
            const name = `${r.firstName} ${r.lastName}`;
            return (
              <li key={r.id} className="bg-card rounded-xl border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {r.patientId ? (
                        <Link
                          href={`${basePath}/patients/${r.patientId}`}
                          className="hover:underline"
                        >
                          {name}
                        </Link>
                      ) : (
                        name
                      )}
                      <span className="text-muted-foreground text-sm font-normal">
                        {formatBirthDate(r.birthDate)} ({ageFrom(r.birthDate)} ans)
                      </span>
                      <InstituteBadge institute={r.institute} />
                      <ReferralStatusBadge status={r.status} />
                      {r.urgent ? (
                        <Badge variant="destructive" className="rounded-md">
                          <AlertTriangle aria-hidden />
                          Urgent
                        </Badge>
                      ) : null}
                    </p>
                    <p className="text-muted-foreground text-sm">
                      {REFERRAL_CHANNEL_LABELS[r.channel]} · {r.referrerName}
                      {r.referrerOrganisation ? `, ${r.referrerOrganisation}` : ""} · reçue le{" "}
                      {formatDateTime(r.createdAt)}
                    </p>
                    <p className="flex flex-wrap gap-1.5">
                      {r.needs.map((need) => (
                        <Badge key={need} variant="outline" className="rounded-md">
                          {REFERRAL_NEED_LABELS[need]}
                        </Badge>
                      ))}
                    </p>
                    {r.comment ? <p className="text-sm">{r.comment}</p> : null}
                    {r.decisionComment ? (
                      <p className="text-muted-foreground text-sm italic">
                        {r.status === "REFUSEE" ? "Motif : " : "Note : "}
                        {r.decisionComment}
                        {r.decidedBy ? ` (${r.decidedBy.name})` : ""}
                      </p>
                    ) : null}
                  </div>
                  {r.status === "A_TRAITER" || r.status === "EN_COMMISSION" ? (
                    <ReferralDecision
                      referralId={r.id}
                      patientName={name}
                      status={r.status}
                      coordinators={coordinators}
                    />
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
