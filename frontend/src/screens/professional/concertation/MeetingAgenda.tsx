import { ListChecks } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { paths } from "@/lib/paths";

import {
  useHoldMeeting,
  useWithdrawItem,
  type ConcertationItem,
  type ConcertationMeeting,
} from "../../../api/pathways";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { formatDate, formatMonthShort, formatWeekday } from "../../../lib/format";
import { OutcomeForm } from "./OutcomeForm";

/** "2026-12-10" read as a calendar day (noon UTC, so no time zone moves it). */
export function meetingDay(day: string): string {
  return `${day}T12:00:00Z`;
}

/** The meeting's day as a small calendar leaf: month above, day number below. */
function DayLeaf({ day }: { day: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-14 shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-card leading-none"
    >
      <span className="text-xs font-medium text-muted-foreground uppercase">{formatMonthShort(day.slice(0, 7))}</span>
      <span className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{Number(day.slice(8, 10))}</span>
    </span>
  );
}

/** One file on the agenda: who, why, who proposed it, and what was decided. */
function AgendaItem({ item, position }: { item: ConcertationItem; position: number }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const withdraw = useWithdrawItem();
  const hasActions = item.can_withdraw || item.can_record_outcome;

  return (
    <li className="grid grid-cols-12 gap-x-3 py-4 first:pt-0 last:pb-0">
      <span className="col-span-1 pt-0.5 text-sm text-muted-foreground tabular-nums" aria-hidden="true">
        {String(position).padStart(2, "0")}
      </span>
      <div className="col-span-11 flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h4 className="text-base">
            <Link
              className="font-semibold text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
              href={paths.pro.patient(item.patient_id)}
            >
              {item.patient_name}
            </Link>
          </h4>
          <p className="leading-relaxed wrap-anywhere">{item.reason}</p>
          <p className="text-sm text-muted-foreground">
            {t("concertation.proposedBy", { name: item.proposed_by_name, date: formatDate(item.proposed_at) })}
          </p>
        </div>

        {item.outcome !== null && !editing && (
          <div className="flex flex-col gap-1 border-l-2 border-foreground pl-3">
            <p className="text-sm font-semibold">{t("concertation.decision")}</p>
            <p className="leading-relaxed wrap-anywhere whitespace-pre-line">{item.outcome}</p>
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              {item.outcome_by_name && <span>{t("concertation.decisionBy", { name: item.outcome_by_name })}</span>}
              {item.task_id && (
                <span className="inline-flex items-center gap-1.5">
                  <ListChecks size={14} strokeWidth={1.7} aria-hidden="true" />
                  {t("concertation.followUpTask")}
                </span>
              )}
            </p>
          </div>
        )}
        {item.outcome === null && item.meeting_status === "held" && (
          <p className="text-sm text-muted-foreground">{t("concertation.noDecision")}</p>
        )}

        {editing ? (
          <OutcomeForm item={item} onDone={() => setEditing(false)} />
        ) : (
          hasActions && (
            <div className="flex flex-wrap items-center gap-2 max-sm:*:flex-1">
              {item.can_record_outcome && (
                <Button variant="secondary" onClick={() => setEditing(true)}>
                  {item.outcome === null ? t("concertation.recordOutcome") : t("concertation.editOutcome")}{" "}
                  <span className="sr-only">{t("concertation.forPatient", { name: item.patient_name })}</span>
                </Button>
              )}
              {item.can_withdraw && (
                <ConfirmButton
                  question={t("concertation.withdrawQuestion")}
                  confirmLabel={t("concertation.withdraw")}
                  onConfirm={() => withdraw.mutate(item.id)}
                  pending={withdraw.isPending}
                >
                  {t("concertation.withdraw")}{" "}
                  <span className="sr-only">{t("concertation.forPatient", { name: item.patient_name })}</span>
                </ConfirmButton>
              )}
            </div>
          )
        )}
      </div>
    </li>
  );
}

/** The agenda items of a meeting, numbered in the order they were proposed. */
export function AgendaList({ meeting }: { meeting: ConcertationMeeting }) {
  const { t } = useTranslation();
  return (
    <>
      {meeting.items.length > 0 ? (
        <ol className="divide-y divide-border">
          {meeting.items.map((item, index) => (
            <AgendaItem key={item.id} item={item} position={index + 1} />
          ))}
        </ol>
      ) : (
        meeting.status === "planned" && <p className="text-muted-foreground">{t("concertation.emptyAgenda")}</p>
      )}
      {meeting.other_items > 0 && (
        <p className="text-sm text-muted-foreground">{t("concertation.otherItems", { count: meeting.other_items })}</p>
      )}
    </>
  );
}

/** An upcoming meeting: its day, its kind, its agenda, and closing it once held. */
export function MeetingAgenda({ meeting }: { meeting: ConcertationMeeting }) {
  const { t } = useTranslation();
  const hold = useHoldMeeting();
  const titleId = `meeting-${meeting.id}`;
  const total = meeting.items.length + meeting.other_items;

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-5 rounded-card border border-border bg-card p-4 md:p-6"
    >
      <header className="flex flex-wrap items-center gap-4">
        <DayLeaf day={meeting.meeting_on} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 id={titleId} className="text-lg font-semibold tracking-tight">
            {t(`concertation.kind.${meeting.kind}`)}
          </h3>
          <p className="text-muted-foreground first-letter:uppercase">
            {formatWeekday(meetingDay(meeting.meeting_on))}
          </p>
        </div>
        <p className="text-sm text-muted-foreground tabular-nums">{t("concertation.files", { count: total })}</p>
      </header>

      <AgendaList meeting={meeting} />

      {meeting.can_hold && (
        <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
          <ConfirmButton
            question={t("concertation.holdQuestion")}
            confirmLabel={t("concertation.holdConfirm")}
            onConfirm={() => hold.mutate(meeting.id)}
            pending={hold.isPending}
          >
            {t("concertation.hold")}
          </ConfirmButton>
        </footer>
      )}
    </article>
  );
}
