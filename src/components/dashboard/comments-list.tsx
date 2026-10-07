import { MessageSquareQuote } from "lucide-react";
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
        <p className="text-muted-foreground text-sm">
          {data.kpis.responses < data.threshold
            ? "Effectif insuffisant pour afficher des commentaires sans risque d'identification."
            : "Aucun commentaire sur la période."}
        </p>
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
