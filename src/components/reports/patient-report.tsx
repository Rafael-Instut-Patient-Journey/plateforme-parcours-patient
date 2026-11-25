import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ScoreChip } from "@/components/clinical/score-chip";
import { AnswerValue } from "@/components/questionnaires/response-view";
import {
  ageFrom,
  formatBirthDate,
  formatDate,
  formatDateTime,
  formatNumber,
  formatShortDate,
  formatTime,
} from "@/lib/format";
import { APPOINTMENT_STATUS_LABELS, INSTITUTE_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { AppointmentItem } from "@/modules/appointments/service";
import { MEASURE_META, TREND_LABELS, formatMeasureValue } from "@/modules/clinical/measures";
import { DISCIPLINE_LABELS } from "@/modules/auth/disciplines";
import {
  CARE_STATUS_LABELS,
  OBJECTIVE_STATUS_LABELS,
  PATHWAY_STATUS_LABELS,
  REVIEW_KIND_LABELS,
  REVIEW_KIND_SHORT,
} from "@/modules/pathways/labels";
import { ASSIGNMENT_STATUS_LABELS, DIMENSION_LABELS } from "@/modules/questionnaires/labels";
import type { PatientReport as Report } from "@/modules/reports/service";
import type { MeasureSummary } from "@/modules/reports/summary";
import { MeasureSparkline } from "./measure-sparkline";

/** A quoted CSS string, safe inside a <style> element. */
function cssString(text: string): string {
  return `"${text
    .replace(/[\\"]/g, "\\$&")
    .replace(/[\r\n]+/g, " ")
    .replace(/</g, "\\3C ")}"`;
}

function Section({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-8 print:mt-6">
      <h2
        id={id}
        className="text-brand-navy border-brand-navy/15 mb-3 flex items-baseline justify-between gap-4 border-b pb-1.5 text-base font-semibold break-after-avoid"
      >
        {title}
        {aside ? <span className="text-muted-foreground text-xs font-normal">{aside}</span> : null}
      </h2>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground text-sm italic">{children}</p>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="break-inside-avoid">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}

function Tile({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="bg-muted/60 rounded-lg px-3 py-2.5 break-inside-avoid">
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="text-lg leading-snug font-semibold">{value}</dd>
      {detail ? <dd className="text-muted-foreground text-xs">{detail}</dd> : null}
    </div>
  );
}

/** Keeps a heading with its table when the table is short enough to fit on one page. */
function KeepTogether({ rows, children }: { rows: number; children: ReactNode }) {
  return <div className={rows <= 15 ? "break-inside-avoid" : undefined}>{children}</div>;
}

const th =
  "text-muted-foreground border-b px-2 py-1.5 text-left text-xs font-medium print:py-1 print:text-[8pt]";
const td = "border-b px-2 py-1.5 align-top print:py-1";

function visitLabel(a: AppointmentItem) {
  return `${formatDate(a.startsAt)} à ${formatTime(a.startsAt)}`;
}

function AppointmentTable({ items, caption }: { items: AppointmentItem[]; caption: string }) {
  return (
    <table className="w-full border-collapse">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className={th}>
            Date
          </th>
          <th scope="col" className={th}>
            Soignant
          </th>
          <th scope="col" className={th}>
            Motif
          </th>
          <th scope="col" className={th}>
            Statut
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((a) => (
          <tr key={a.id} className="break-inside-avoid">
            <td className={cn(td, "whitespace-nowrap tabular-nums")}>{visitLabel(a)}</td>
            <td className={td}>{a.doctor.name}</td>
            <td className={td}>{a.motive}</td>
            <td className={cn(td, "whitespace-nowrap")}>{APPOINTMENT_STATUS_LABELS[a.status]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MeasureTile({ summary }: { summary: MeasureSummary }) {
  const { trend } = summary;
  const Icon = !trend || trend.steady ? Minus : trend.diff > 0 ? ArrowUpRight : ArrowDownRight;
  const meta = MEASURE_META[summary.type];
  const unit = meta.unit.startsWith("/") ? meta.unit : ` ${meta.unit}`;
  return (
    <div className="flex flex-col gap-1.5 rounded-lg border p-3 break-inside-avoid">
      <dt className="text-muted-foreground text-xs">
        {summary.label}
        {summary.type === "BLOOD_PRESSURE" ? " (courbe : systolique)" : ""}
      </dt>
      <dd className="text-lg leading-tight font-semibold">{formatMeasureValue(summary.latest)}</dd>
      <dd className="text-muted-foreground text-xs">
        le {formatShortDate(summary.latest.measuredAt)} · {summary.count} mesure
        {summary.count > 1 ? "s" : ""}
      </dd>
      <dd>
        <MeasureSparkline points={summary.recent} label={summary.label} />
      </dd>
      {trend ? (
        <dd
          className={cn(
            "flex items-center gap-1 text-xs",
            trend.verdict === "better"
              ? "text-success"
              : trend.verdict === "worse"
                ? "text-warning"
                : "text-muted-foreground",
          )}
        >
          <Icon className="size-3.5 shrink-0" aria-hidden />
          {trend.steady
            ? "Stable"
            : `${trend.diff > 0 ? "+" : ""}${formatNumber(trend.diff)}${unit}`}{" "}
          depuis le {formatShortDate(trend.first.measuredAt)}
          {trend.verdict ? ` · ${TREND_LABELS[trend.verdict]}` : ""}
        </dd>
      ) : null}
      {summary.count > 1 ? (
        <dd className="text-muted-foreground text-xs">
          Min. {formatNumber(summary.min)} · max. {formatNumber(summary.max)}
        </dd>
      ) : null}
    </div>
  );
}

function PathwaySection({ pathway }: { pathway: NonNullable<Report["pathway"]> }) {
  const scored = pathway.reviews.filter((r) => r.qualityOfLife !== null || r.wellBeing !== null);
  return (
    <Section id="report-pathway" title="Parcours" aside={PATHWAY_STATUS_LABELS[pathway.status]}>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
        <Field label="Coordinatrice">{pathway.coordinator?.name ?? "À désigner"}</Field>
        <Field label="Début (hôpital de jour)">
          {pathway.startedAt ? formatDate(pathway.startedAt) : "À venir"}
        </Field>
        <Field label="Prochain bilan">
          {pathway.nextReviewDueAt ? formatDate(pathway.nextReviewDueAt) : "—"}
        </Field>
        <Field label="Fin">{pathway.endedAt ? formatDate(pathway.endedAt) : "—"}</Field>
      </dl>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        <div className="break-inside-avoid">
          <h3 className="mb-1 text-sm font-semibold">Objectifs</h3>
          {pathway.objectives.length === 0 ? (
            <Empty>Aucun objectif.</Empty>
          ) : (
            <ul className="space-y-1">
              {pathway.objectives.map((o) => (
                <li key={o.id}>
                  {o.label}{" "}
                  <span className="text-muted-foreground text-xs">
                    ({OBJECTIVE_STATUS_LABELS[o.status].toLowerCase()})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="break-inside-avoid">
          <h3 className="mb-1 text-sm font-semibold">Soins</h3>
          {pathway.cares.length === 0 ? (
            <Empty>Aucun soin.</Empty>
          ) : (
            <ul className="space-y-1">
              {pathway.cares.map((c) => (
                <li key={c.id}>
                  {DISCIPLINE_LABELS[c.discipline]}
                  {c.practitioner ? ` · ${c.practitioner.name}` : ""}{" "}
                  <span className="text-muted-foreground text-xs">
                    ({CARE_STATUS_LABELS[c.status].toLowerCase()})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      {scored.length > 0 ? (
        <KeepTogether rows={scored.length}>
          <h3 className="mt-5 mb-1 text-sm font-semibold break-after-avoid">
            Qualité de vie et bien-être aux bilans (sur 100, plus haut = mieux)
          </h3>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th scope="col" className={th}>
                  Bilan
                </th>
                <th scope="col" className={th}>
                  Qualité de vie
                </th>
                <th scope="col" className={th}>
                  Bien-être psychologique
                </th>
              </tr>
            </thead>
            <tbody>
              {scored.map((r) => (
                <tr key={r.id} className="break-inside-avoid">
                  <td className={td}>
                    {REVIEW_KIND_SHORT[r.kind]} · {formatDate(r.date)}
                  </td>
                  <td className={cn(td, "tabular-nums")}>{r.qualityOfLife ?? "—"}</td>
                  <td className={cn(td, "tabular-nums")}>{r.wellBeing ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </KeepTogether>
      ) : null}
      {pathway.reviews.some((r) => r.summary) ? (
        <>
          <h3 className="mt-5 mb-2 text-sm font-semibold break-after-avoid">
            Bilans d&apos;évaluation
          </h3>
          <ol className="space-y-3">
            {pathway.reviews.map((r) => (
              <li key={r.id} className="border-brand-navy/20 border-l-2 pl-3 break-inside-avoid">
                <p className="text-muted-foreground text-xs">
                  {REVIEW_KIND_LABELS[r.kind]} · {formatDate(r.date)} · {r.author.name}
                </p>
                {r.summary ? <p className="whitespace-pre-line">{r.summary}</p> : null}
                {r.patientFeedback ? (
                  <p className="text-muted-foreground italic">
                    Avis du patient : {r.patientFeedback}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </Section>
  );
}

/** The complete, printable follow-up report of one patient (doctor space). */
export function PatientReport({ report }: { report: Report }) {
  const { patient, stats, highlights, measures, appointments } = report;
  const fullName = `${patient.firstName} ${patient.lastName}`;
  const pageHeader = `${patient.lastName.toUpperCase()} ${patient.firstName} · ${formatBirthDate(patient.birthDate)}`;
  const marginFont = "font: 8pt system-ui, sans-serif; color: #55616b;";

  return (
    <article
      aria-label={`Rapport de suivi de ${fullName}`}
      className="bg-card text-foreground mx-auto max-w-[210mm] rounded-xl border p-6 text-sm shadow-sm [print-color-adjust:exact] sm:p-10 print:max-w-none print:rounded-none print:border-0 print:p-0 print:text-[9pt] print:shadow-none"
    >
      {/* Every printed page names the patient (medical document rule). */}
      <style>{`@page {
  @top-left { content: ${cssString(pageHeader)}; ${marginFont} }
  @top-right { content: "Rapport de suivi patient · Confidentiel"; ${marginFont} }
}`}</style>

      <header className="border-brand-navy flex flex-wrap items-start justify-between gap-6 border-b-2 pb-4">
        <div className="flex items-center gap-3">
          <Logo px={48} className="size-12" />
          <div className="leading-tight">
            <p className="text-brand-navy text-base font-semibold">Institut Rafaël</p>
            <p className="text-muted-foreground text-xs">Plateforme de parcours patient</p>
          </div>
        </div>
        <div className="sm:text-right">
          <h1 className="text-brand-navy text-xl font-semibold tracking-tight">
            Rapport de suivi patient
          </h1>
          <p className="text-muted-foreground text-xs">
            Édité le {formatDateTime(report.generatedAt)} par {report.authorName}
          </p>
        </div>
      </header>
      <p className="bg-muted mt-3 rounded-md px-3 py-1.5 text-xs">
        Document confidentiel contenant des données de santé, réservé à l&apos;équipe soignante.
        Données fictives (environnement de démonstration).
      </p>

      <Section id="report-identity" title="Identité">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-3">
          <Field label="Patient">{fullName}</Field>
          <Field label="Date de naissance">
            {formatBirthDate(patient.birthDate)} ({ageFrom(patient.birthDate)} ans)
          </Field>
          <Field label="Institut">{INSTITUTE_LABELS[patient.institute]}</Field>
          <Field label="Téléphone">{patient.phone}</Field>
          <Field label="E-mail">{patient.email}</Field>
          <Field label="Coordinatrice référente">{patient.coordinator?.name ?? "À désigner"}</Field>
          <Field label="Dossier créé le">{formatDate(patient.createdAt)}</Field>
          <Field label="Statut du dossier">
            {patient.archivedAt ? `Archivé le ${formatDate(patient.archivedAt)}` : "Actif"}
          </Field>
        </dl>
      </Section>

      {report.pathway ? <PathwaySection pathway={report.pathway} /> : null}

      <Section id="report-summary" title="Synthèse">
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Tile
            label="Consultations réalisées"
            value={stats.consultations}
            detail={
              stats.missed
                ? `${stats.missed} rendez-vous manqué${stats.missed > 1 ? "s" : ""}`
                : "Aucun rendez-vous manqué"
            }
          />
          <Tile
            label="Dernière consultation"
            value={stats.lastConsultation ? formatShortDate(stats.lastConsultation.startsAt) : "—"}
            detail={stats.lastConsultation?.doctor.name}
          />
          <Tile
            label="Prochain rendez-vous"
            value={stats.nextAppointment ? formatShortDate(stats.nextAppointment.startsAt) : "—"}
            detail={
              stats.nextAppointment
                ? `${formatTime(stats.nextAppointment.startsAt)} · ${stats.nextAppointment.doctor.name}`
                : "Aucun rendez-vous prévu"
            }
          />
          <Tile
            label="Questionnaires complétés"
            value={`${stats.questionnairesCompleted} / ${stats.questionnairesSent}`}
            detail="réponses / envois"
          />
          <Tile
            label="Satisfaction moyenne"
            value={
              highlights.satisfactionAverage === null
                ? "—"
                : `${formatNumber(highlights.satisfactionAverage)} / 5`
            }
            detail={
              highlights.satisfactionAnswers
                ? `sur ${highlights.satisfactionAnswers} réponses`
                : "Aucune réponse"
            }
          />
          <Tile
            label="Dernière recommandation"
            value={
              highlights.lastRecommendation ? `${highlights.lastRecommendation.value} / 10` : "—"
            }
            detail={
              highlights.lastRecommendation
                ? `le ${formatShortDate(highlights.lastRecommendation.submittedAt)}`
                : "Aucune réponse"
            }
          />
        </dl>
      </Section>

      <Section
        id="report-measures"
        title="Mesures de suivi"
        aside={`${measures.newestFirst.length} mesure${measures.newestFirst.length > 1 ? "s" : ""}`}
      >
        {measures.summaries.length === 0 ? (
          <Empty>Aucune mesure enregistrée.</Empty>
        ) : (
          <>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {measures.summaries.map((summary) => (
                <MeasureTile key={summary.type} summary={summary} />
              ))}
            </dl>
            <h3 className="mt-5 mb-1 text-sm font-semibold break-after-avoid">
              Historique des mesures
            </h3>
            <table className="w-full border-collapse">
              <caption className="sr-only">
                Toutes les mesures, de la plus récente à la plus ancienne
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    Date
                  </th>
                  <th scope="col" className={th}>
                    Mesure
                  </th>
                  <th scope="col" className={th}>
                    Valeur
                  </th>
                  <th scope="col" className={th}>
                    Saisie par
                  </th>
                </tr>
              </thead>
              <tbody>
                {measures.newestFirst.map((m) => (
                  <tr key={m.id} className="break-inside-avoid">
                    <td className={cn(td, "whitespace-nowrap tabular-nums")}>
                      {formatDateTime(m.measuredAt)}
                    </td>
                    <td className={td}>{MEASURE_META[m.type].label}</td>
                    <td className={cn(td, "font-medium whitespace-nowrap tabular-nums")}>
                      {formatMeasureValue(m)}
                    </td>
                    <td className={td}>{m.authorName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </Section>

      <Section
        id="report-notes"
        title="Comptes rendus"
        aside={`${report.notes.length} compte${report.notes.length > 1 ? "s" : ""} rendu${report.notes.length > 1 ? "s" : ""}`}
      >
        {report.notes.length === 0 ? (
          <Empty>Aucun compte rendu.</Empty>
        ) : (
          <ol className="space-y-3">
            {report.notes.map((note) => (
              <li key={note.id} className="border-brand-navy/20 border-l-2 pl-3 break-inside-avoid">
                <p className="text-muted-foreground text-xs">
                  {note.discipline ? `${DISCIPLINE_LABELS[note.discipline]} · ` : ""}
                  {formatDateTime(note.createdAt)} · {note.doctor.name}
                </p>
                <p className="whitespace-pre-line">{note.content}</p>
                {note.scores.length > 0 ? (
                  <p className="mt-1 flex flex-wrap gap-1.5">
                    {note.scores.map((score) => (
                      <ScoreChip key={score.id} type={score.type} value={score.value} />
                    ))}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section
        id="report-appointments"
        title="Rendez-vous"
        aside={`${appointments.upcoming.length + appointments.past.length} au total`}
      >
        <KeepTogether rows={appointments.upcoming.length}>
          <h3 className="mb-1 text-sm font-semibold break-after-avoid">
            À venir ({appointments.upcoming.length})
          </h3>
          {appointments.upcoming.length === 0 ? (
            <Empty>Aucun rendez-vous à venir.</Empty>
          ) : (
            <AppointmentTable items={appointments.upcoming} caption="Rendez-vous à venir" />
          )}
        </KeepTogether>
        <KeepTogether rows={appointments.past.length}>
          <h3 className="mt-5 mb-1 text-sm font-semibold break-after-avoid">
            Historique ({appointments.past.length})
          </h3>
          {appointments.past.length === 0 ? (
            <Empty>Aucun rendez-vous passé.</Empty>
          ) : (
            <AppointmentTable items={appointments.past} caption="Historique des rendez-vous" />
          )}
        </KeepTogether>
      </Section>

      <Section
        id="report-questionnaires"
        title="Questionnaires"
        aside={`${stats.questionnairesCompleted} réponse${stats.questionnairesCompleted > 1 ? "s" : ""} sur ${stats.questionnairesSent} envoi${stats.questionnairesSent > 1 ? "s" : ""}`}
      >
        {report.assignments.length === 0 ? (
          <Empty>Aucun questionnaire envoyé.</Empty>
        ) : (
          <KeepTogether rows={report.assignments.length}>
            <table className="w-full border-collapse">
              <caption className="sr-only">Questionnaires envoyés au patient</caption>
              <thead>
                <tr>
                  <th scope="col" className={th}>
                    Questionnaire
                  </th>
                  <th scope="col" className={th}>
                    Envoyé le
                  </th>
                  <th scope="col" className={th}>
                    Statut
                  </th>
                  <th scope="col" className={th}>
                    Répondu le
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.assignments.map((a) => (
                  <tr key={a.id} className="break-inside-avoid">
                    <td className={td}>{a.questionnaire.title}</td>
                    <td className={cn(td, "whitespace-nowrap tabular-nums")}>
                      {formatShortDate(a.sentAt)}
                    </td>
                    <td className={cn(td, "whitespace-nowrap")}>
                      {ASSIGNMENT_STATUS_LABELS[a.status]}
                    </td>
                    <td className={cn(td, "whitespace-nowrap tabular-nums")}>
                      {a.response ? formatShortDate(a.response.submittedAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </KeepTogether>
        )}

        {report.responses.length > 0 ? (
          <>
            <h3 className="mt-5 mb-2 text-sm font-semibold break-after-avoid">
              Réponses détaillées
            </h3>
            <div className="space-y-4">
              {report.responses.map((response) => (
                <div key={response.id} className="rounded-lg border p-3 break-inside-avoid">
                  <p className="font-medium">
                    {response.questionnaire.title}
                    <span className="text-muted-foreground font-normal">
                      {" "}
                      · répondu le {formatShortDate(response.submittedAt)}
                    </span>
                  </p>
                  <dl className="mt-2 divide-y">
                    {response.items.map((item) => (
                      <div
                        key={item.question.id}
                        className="grid grid-cols-[minmax(0,1fr)_minmax(0,14rem)] gap-4 py-1.5 print:py-1"
                      >
                        <dt className="text-muted-foreground">
                          {item.question.label}
                          {item.question.dimension ? (
                            <span className="text-xs">
                              {" "}
                              ({DIMENSION_LABELS[item.question.dimension]})
                            </span>
                          ) : null}
                        </dt>
                        <dd>
                          <AnswerValue item={item} />
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          </>
        ) : null}
      </Section>

      <footer className="text-muted-foreground mt-10 border-t pt-3 text-xs">
        Rapport généré depuis la plateforme de parcours patient de l&apos;Institut Rafaël. Il
        rassemble les informations saisies dans la plateforme et ne remplace pas le dossier médical.
      </footer>
    </article>
  );
}
