import { Lock, MessageSquareQuote } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { InstituteBadge } from "@/components/status-badge";
import { formatShortDate } from "@/lib/format";
import type { DashboardData } from "@/modules/dashboard/service";

/** Latest free comments, shown without any patient identity. */
export function CommentsList({ data }: { data: DashboardData }) {
  return (
    <section
      className="bg-card flex flex-col gap-3 rounded-xl border p-4"
      aria-labelledby="comments"
    >
      <h2 id="comments" className="flex items-center gap-2 text-sm font-medium">
        <MessageSquareQuote className="text-primary size-4" aria-hidden />
        Derniers commentaires libres
      </h2>
      {data.comments.length === 0 ? (
        data.kpis.responses < data.threshold ? (
          <EmptyState
            compact
            icon={Lock}
            title="Effectif insuffisant"
            description="Les commentaires ne sont pas affichés en dessous du seuil d'effectif, pour éviter toute identification."
          />
        ) : (
          <EmptyState compact icon={MessageSquareQuote} title="Aucun commentaire sur la période" />
        )
      ) : (
        <ul className="space-y-3">
          {data.comments.map((comment) => (
            <li key={comment.id} className="bg-muted/50 rounded-lg p-3">
              <blockquote className="text-sm">« {comment.text} »</blockquote>
              <p className="text-muted-foreground mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span>{formatShortDate(comment.submittedAt)}</span>
                <span aria-hidden>·</span>
                <span>{comment.questionnaireTitle}</span>
                <InstituteBadge institute={comment.institute} />
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
