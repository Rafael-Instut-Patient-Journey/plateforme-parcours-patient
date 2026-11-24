import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarClock,
  Flag,
  Minus,
  Route,
  Target,
} from "lucide-react";
import { ScoreSparkline } from "@/components/charts/score-sparkline";
import { EmptyState } from "@/components/empty-state";
import { PathwayStatusBadge } from "@/components/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import {
  CARE_STATUS_LABELS,
  OBJECTIVE_STATUS_LABELS,
  REFERRAL_CHANNEL_LABELS,
  REFERRAL_NEED_LABELS,
  REVIEW_KIND_LABELS,
} from "@/modules/pathways/labels";
import type { PatientPathway } from "@/modules/pathways/service";
import {
  CareStatusSelect,
  EndPathwayDialog,
  ObjectiveStatusSelect,
  ReviewDialog,
} from "./pathway-controls";

function ScoreTile({ label, points }: { label: string; points: { at: Date; value: number }[] }) {
  if (points.length === 0) return null;
  const first = points[0];
  const last = points.at(-1)!;
  const diff = last.value - first.value;
  const Icon = Math.abs(diff) < 5 ? Minus : diff > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border p-3 break-inside-avoid">
      <p className="text-muted-foreground text-xs">{label}</p>
      <p className="text-lg leading-tight font-semibold">{last.value} / 100</p>
      <ScoreSparkline points={points} label={label} />
      {points.length > 1 ? (
        <p
          className={cn(
            "flex items-center gap-1 text-xs",
            Math.abs(diff) < 5
              ? "text-muted-foreground"
              : diff > 0
                ? "text-success"
                : "text-warning",
          )}
        >
          <Icon className="size-3.5 shrink-0" aria-hidden />
          {Math.abs(diff) < 5
            ? "Stable"
            : `${diff > 0 ? "+" : ""}${diff} points ${diff > 0 ? "· en amélioration" : "· à surveiller"}`}{" "}
          depuis le bilan initial
        </p>
      ) : (
        <p className="text-muted-foreground text-xs">Premier score, au bilan initial</p>
      )}
    </div>
  );
}

/**
 * The patient's pathway as each profile may see it: the coordination manages
 * it; the care team reads it with the review notes; the secretariat and the
 * patient see the organisational part (and the patient their own scores).
 */
export function PathwayPanel({ pathway }: { pathway: PatientPathway | null }) {
  if (!pathway) {
    return (
      <EmptyState
        icon={Route}
        title="Aucun parcours pour le moment"
        description="Un parcours s'ouvre quand la demande d'entrée est acceptée."
      />
    );
  }
  const { access } = pathway;
  const open = pathway.status === "HDJ_A_PLANIFIER" || pathway.status === "EN_COURS";
  const scores = (key: "qualityOfLife" | "wellBeing") =>
    pathway.reviews.flatMap((r) => (r[key] === null ? [] : [{ at: r.date, value: r[key]! }]));

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <Route className="text-primary size-5" aria-hidden />
              Parcours
              <PathwayStatusBadge status={pathway.status} />
            </CardTitle>
            <dl className="text-muted-foreground flex flex-wrap gap-x-5 gap-y-1 text-sm">
              <div className="flex gap-1">
                <dt>Coordinatrice :</dt>
                <dd className="text-foreground">{pathway.coordinator?.name ?? "à désigner"}</dd>
              </div>
              {pathway.startedAt ? (
                <div className="flex gap-1">
                  <dt>Début :</dt>
                  <dd className="text-foreground">{formatDate(pathway.startedAt)}</dd>
                </div>
              ) : null}
              {pathway.nextReviewDueAt && open ? (
                <div className="flex gap-1">
                  <dt>Prochain bilan :</dt>
                  <dd
                    className={cn(
                      pathway.reviewDue ? "text-warning font-medium" : "text-foreground",
                    )}
                  >
                    {formatDate(pathway.nextReviewDueAt)}
                    {pathway.reviewDue ? " (à prévoir)" : ""}
                  </dd>
                </div>
              ) : null}
            </dl>
          </div>
          {access.manage && open ? (
            <div className="flex flex-wrap gap-2">
              <ReviewDialog
                pathwayId={pathway.id}
                suggestedKind={pathway.suggestedKind}
                existingCares={pathway.cares.map((c) => c.discipline)}
              />
              <EndPathwayDialog pathwayId={pathway.id} />
            </div>
          ) : null}
        </CardHeader>
        <CardContent>
          <ol
            className="border-muted relative space-y-4 border-l-2 pl-5"
            aria-label="Étapes du parcours"
          >
            {pathway.referral ? (
              <li>
                <span
                  className="bg-muted absolute -left-[7px] mt-1.5 size-3 rounded-full"
                  aria-hidden
                />
                <p className="text-sm font-medium">
                  Demande d&apos;entrée · {formatDate(pathway.referral.createdAt)}
                </p>
                <p className="text-muted-foreground text-xs">
                  {REFERRAL_CHANNEL_LABELS[pathway.referral.channel]} ·{" "}
                  {pathway.referral.referrerName}
                  {" · "}
                  {pathway.referral.needs.map((n) => REFERRAL_NEED_LABELS[n]).join(", ")}
                </p>
              </li>
            ) : null}
            <li>
              <span
                className={cn(
                  "absolute -left-[7px] mt-1.5 size-3 rounded-full",
                  pathway.startedAt ? "bg-primary" : "bg-warning",
                )}
                aria-hidden
              />
              <p className="text-sm font-medium">
                Hôpital de jour
                {pathway.hdjAt ? ` · ${formatDateTime(pathway.hdjAt)}` : " · à planifier"}
              </p>
              <p className="text-muted-foreground text-xs">
                Évaluations nutrition, activité physique et psychologie, puis coordination.
                {pathway.hdjConvokedAt
                  ? ` Convoqué le ${formatDate(pathway.hdjConvokedAt)}.`
                  : pathway.hdjAt && !pathway.startedAt
                    ? " Convocation à envoyer."
                    : ""}
              </p>
            </li>
            {pathway.reviews.map((review) => (
              <li key={review.id}>
                <span
                  className="bg-primary absolute -left-[7px] mt-1.5 size-3 rounded-full"
                  aria-hidden
                />
                <p className="text-sm font-medium">
                  {REVIEW_KIND_LABELS[review.kind]} · {formatDate(review.date)}
                </p>
                <p className="text-muted-foreground text-xs">{review.author.name}</p>
                {review.summary ? (
                  <p className="mt-1 text-sm whitespace-pre-line">{review.summary}</p>
                ) : null}
                {review.patientFeedback ? (
                  <p className="text-muted-foreground mt-1 text-sm italic">
                    Avis du patient : {review.patientFeedback}
                  </p>
                ) : null}
              </li>
            ))}
            {pathway.endedAt ? (
              <li>
                <span
                  className="bg-success absolute -left-[7px] mt-1.5 size-3 rounded-full"
                  aria-hidden
                />
                <p className="text-sm font-medium">
                  Fin du parcours · {formatDate(pathway.endedAt)}
                </p>
                {pathway.endReason ? (
                  <p className="text-muted-foreground text-xs">{pathway.endReason}</p>
                ) : null}
              </li>
            ) : null}
          </ol>
        </CardContent>
      </Card>

      {access.scores && (scores("qualityOfLife").length > 0 || scores("wellBeing").length > 0) ? (
        <section aria-labelledby="pathway-scores" className="space-y-2">
          <h3 id="pathway-scores" className="text-sm font-semibold">
            Évolution aux bilans (score sur 100, plus haut = mieux)
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <ScoreTile label="Qualité de vie" points={scores("qualityOfLife")} />
            <ScoreTile label="Bien-être psychologique" points={scores("wellBeing")} />
          </div>
        </section>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Target className="text-primary size-5" aria-hidden />
              Objectifs
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pathway.objectives.length === 0 ? (
              <EmptyState compact icon={Target} title="Fixés au bilan initial" />
            ) : (
              <ul className="divide-y text-sm">
                {pathway.objectives.map((objective) => (
                  <li key={objective.id} className="flex items-center justify-between gap-3 py-2">
                    <span
                      className={cn(
                        objective.status === "ABANDONNE" && "text-muted-foreground line-through",
                      )}
                    >
                      {objective.label}
                    </span>
                    {access.manage && open ? (
                      <ObjectiveStatusSelect
                        objectiveId={objective.id}
                        status={objective.status}
                        label={objective.label}
                      />
                    ) : (
                      <span className="text-muted-foreground shrink-0 text-xs">
                        {OBJECTIVE_STATUS_LABELS[objective.status]}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Flag className="text-primary size-5" aria-hidden />
              Soins proposés
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pathway.cares.length === 0 ? (
              <EmptyState compact icon={CalendarClock} title="Proposés au bilan initial" />
            ) : (
              <ul className="divide-y text-sm">
                {pathway.cares.map((care) => (
                  <li key={care.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      <span className="block font-medium">
                        {DISCIPLINE_LABELS[care.discipline]}
                      </span>
                      {care.practitioner ? (
                        <span className="text-muted-foreground block text-xs">
                          {care.practitioner.name}
                        </span>
                      ) : null}
                    </span>
                    {access.manage && open ? (
                      <CareStatusSelect
                        careId={care.id}
                        status={care.status}
                        label={DISCIPLINE_LABELS[care.discipline]}
                      />
                    ) : (
                      <span className="text-muted-foreground shrink-0 text-xs">
                        {CARE_STATUS_LABELS[care.status]}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
