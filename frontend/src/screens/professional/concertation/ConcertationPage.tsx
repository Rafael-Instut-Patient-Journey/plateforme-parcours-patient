"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { FieldError } from "@/components/ui/field";

import {
  useConcertations,
  usePlanMeeting,
  type ConcertationBoard,
  type ConcertationMeeting,
  type MeetingKind,
} from "../../../api/pathways";
import { EmptyState } from "../../../components/feedback/states";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatDate } from "../../../lib/format";
import { instituteToday } from "../../../lib/time";
import { AgendaList, MeetingAgenda, meetingDay } from "./MeetingAgenda";

const KINDS: MeetingKind[] = ["coordination", "rct"];

/** A coordinator sets the kind and day of the next meeting; the day comes pre-filled when known. */
function PlanMeetingForm({ board, onDone }: { board: ConcertationBoard; onDone: () => void }) {
  const { t } = useTranslation();
  const plan = usePlanMeeting();
  const suggested = (kind: MeetingKind) => board.suggestions.find((s) => s.kind === kind)?.meeting_on ?? "";
  const [kind, setKind] = useState<MeetingKind>("coordination");
  const [day, setDay] = useState(suggested("coordination"));

  function submit(event: FormEvent) {
    event.preventDefault();
    plan.mutate({ kind, meeting_on: day }, { onSuccess: onDone });
  }

  return (
    <form
      className="mb-8 flex flex-col gap-5 rounded-card border border-border bg-muted p-4 md:p-6"
      onSubmit={submit}
      aria-label={t("concertation.plan")}
    >
      <div className="grid gap-4 md:grid-cols-12">
        <SelectField
          className="md:col-span-7"
          label={t("concertation.planKind")}
          value={kind}
          onChange={(event) => {
            const next = event.target.value as MeetingKind;
            setKind(next);
            setDay(suggested(next) || day);
          }}
        >
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`concertation.kind.${k}`)}
            </option>
          ))}
        </SelectField>
        <TextField
          className="md:col-span-5"
          type="date"
          label={t("concertation.planDate")}
          hint={suggested(kind) ? t("concertation.planDateHint") : undefined}
          min={instituteToday()}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          required
        />
      </div>
      {plan.isError && <FieldError>{t("concertation.planFailed")}</FieldError>}
      <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
        <Button type="submit" pending={plan.isPending} disabled={day === ""}>
          {t("concertation.planSubmit")}
        </Button>
        <Button variant="quiet" onClick={onDone} disabled={plan.isPending}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}

/** A held meeting, folded to one line until opened: read-only history. */
function PastMeeting({ meeting }: { meeting: ConcertationMeeting }) {
  const { t } = useTranslation();
  const total = meeting.items.length + meeting.other_items;
  return (
    <li>
      <details className="group">
        <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 py-3 marker:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
          <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-4">
            <span className="shrink-0 font-medium tabular-nums sm:w-44">
              {formatDate(meetingDay(meeting.meeting_on))}
            </span>
            <span className="min-w-0 text-muted-foreground sm:text-foreground">
              {t(`concertation.kind.${meeting.kind}`)}
            </span>
          </span>
          <span className="text-sm text-muted-foreground tabular-nums max-sm:hidden">
            {t("concertation.files", { count: total })}
          </span>
          <ChevronDown
            size={16}
            strokeWidth={1.7}
            className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
            aria-hidden="true"
          />
        </summary>
        <div className="flex flex-col gap-4 pt-2 pb-6">
          <AgendaList meeting={meeting} />
        </div>
      </details>
    </li>
  );
}

/**
 * The weekly coordination meeting and RCT: upcoming agendas first, held meetings folded below.
 * Each reader sees the files of patients in their care teams; coordinators also plan meetings,
 * record decisions and close them.
 */
export function ConcertationPage() {
  const { t } = useTranslation();
  const board = useConcertations();
  const [planning, setPlanning] = useState(false);

  return (
    // Left-aligned with the space's other pages; the agenda keeps a reading width.
    <div className="max-w-4xl">
      <PageHeader title={t("concertation.title")}>
        {board.data?.can_plan && !planning && (
          <Button onClick={() => setPlanning(true)}>
            <Plus aria-hidden="true" />
            {t("concertation.plan")}
          </Button>
        )}
      </PageHeader>
      <QueryState query={board}>
        {(data) => (
          <>
            <p className="mb-8 max-w-2xl text-muted-foreground">{t("concertation.intro")}</p>
            {planning && <PlanMeetingForm board={data} onDone={() => setPlanning(false)} />}

            <section aria-labelledby="upcoming-title" className="mb-12 flex flex-col gap-4">
              <h2 id="upcoming-title" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {t("concertation.upcoming")}
              </h2>
              {data.upcoming.length === 0 ? (
                <EmptyState title={t("concertation.noUpcoming")}>
                  <p>{data.can_plan ? t("concertation.noUpcomingPlanner") : t("concertation.noUpcomingMember")}</p>
                </EmptyState>
              ) : (
                data.upcoming.map((meeting) => <MeetingAgenda key={meeting.id} meeting={meeting} />)
              )}
            </section>

            <section aria-labelledby="past-title" className="flex flex-col gap-2">
              <h2 id="past-title" className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                {t("concertation.past")}
              </h2>
              {data.past.length === 0 ? (
                <p className="text-muted-foreground">{t("concertation.pastEmpty")}</p>
              ) : (
                <ul className="divide-y divide-border border-y border-border">
                  {data.past.map((meeting) => (
                    <PastMeeting key={meeting.id} meeting={meeting} />
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </QueryState>
    </div>
  );
}
