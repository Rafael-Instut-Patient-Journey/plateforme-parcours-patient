import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, ChevronRight, ClipboardCheck, ClipboardList } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { formatShortDate } from "@/lib/format";
import { requireRole } from "@/modules/auth/session";
import { listOwnAssignments } from "@/modules/questionnaires/service";

export const metadata: Metadata = { title: "Questionnaires" };

export default async function PatientQuestionnairesPage() {
  const user = await requireRole("PATIENT");
  const assignments = await listOwnAssignments(user);
  const pending = assignments.filter((a) => a.status === "PENDING");
  const completed = assignments.filter((a) => a.status === "COMPLETED");

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Questionnaires</h1>
        <p className="text-muted-foreground">
          Votre avis nous aide à améliorer l&apos;accueil et l&apos;accompagnement.
        </p>
      </div>

      <section aria-labelledby="todo-title" className="space-y-3">
        <h2 id="todo-title" className="font-semibold">
          À remplir ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <EmptyState
            compact
            icon={ClipboardCheck}
            title="Aucun questionnaire en attente"
            description="Les nouveaux questionnaires qui vous sont proposés apparaîtront ici."
          />
        ) : (
          <ul className="space-y-2">
            {pending.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/patient/questionnaires/${a.id}`}
                  className="bg-card hover:border-primary/40 flex min-h-16 items-center gap-3 rounded-xl border px-4 py-3"
                >
                  <span className="flex-1">
                    <span className="block font-medium">{a.questionnaire.title}</span>
                    <span className="text-muted-foreground text-sm">
                      Reçu le {formatShortDate(a.sentAt)}
                      {a.hasDraft ? " · en cours" : ""}
                    </span>
                  </span>
                  <span className="text-primary text-sm font-medium">
                    {a.hasDraft ? "Reprendre" : "Répondre"}
                  </span>
                  <ChevronRight className="text-primary size-5" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="done-title" className="space-y-3">
        <h2 id="done-title" className="font-semibold">
          Terminés ({completed.length})
        </h2>
        {completed.length === 0 ? (
          <EmptyState
            compact
            icon={ClipboardList}
            title="Aucun questionnaire terminé"
            description="Vos réponses envoyées apparaîtront ici."
          />
        ) : (
          <ul className="bg-card divide-y rounded-xl border">
            {completed.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3">
                <CircleCheck className="text-success size-5 shrink-0" aria-hidden />
                <span className="flex-1">
                  <span className="block text-sm font-medium">{a.questionnaire.title}</span>
                  <span className="text-muted-foreground text-xs">
                    Répondu le {a.response ? formatShortDate(a.response.submittedAt) : "—"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
