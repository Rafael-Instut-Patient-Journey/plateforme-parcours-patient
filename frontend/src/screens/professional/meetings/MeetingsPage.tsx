"use client";

import { ArrowLeft, CalendarPlus, DoorOpen, Plus, Video } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useMe } from "../../../api/identity_access";
import { fetchMeetingCalendar, useCancelMeeting, useMyMeetings, type Meeting } from "../../../api/meetings";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { downloadText } from "../../../lib/download";
import { formatTime, formatWeekday } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { paths } from "../../../lib/paths";
import { addDays, instituteDate, instituteToday } from "../../../lib/time";
import { MeetingForm } from "./MeetingForm";

// The next four weeks: what people plan meetings for.
const DAYS_SHOWN = 27;

/**
 * Staff meetings: book a room that fits everyone, invite colleagues, then add the meeting to
 * Outlook or join it on Teams. The Institute keeps its own tools; Cordi keeps the rooms.
 */
export function MeetingsPage() {
  const { t } = useTranslation();
  usePageTitle(t("meetings.title"));
  const { data: me } = useMe();
  const [editing, setEditing] = useState<Meeting | "new" | null>(null);
  const today = instituteToday();
  const meetings = useMyMeetings(today, addDays(today, DAYS_SHOWN));

  return (
    <div className="flex flex-col gap-6">
      {me?.role === "secretary" && (
        <Link
          href={paths.reception.rooms}
          className="inline-flex min-h-11 items-center gap-2 self-start text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("meetings.backToRooms")}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="mb-3 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">
            {t("meetings.title")}
          </h1>
          <p className="max-w-2xl text-sm text-muted-foreground">{t("meetings.intro")}</p>
        </div>
        {editing === null && (
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" />
            {t("meetings.new")}
          </Button>
        )}
      </div>
      {editing !== null && (
        <MeetingForm
          key={editing === "new" ? "new" : editing.id}
          meeting={editing === "new" ? undefined : editing}
          onDone={() => setEditing(null)}
        />
      )}
      <QueryState
        query={meetings}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("meetings.empty"),
          children: <p>{t("meetings.emptyHint")}</p>,
        }}
      >
        {(list) => <MeetingDays meetings={list} onEdit={setEditing} />}
      </QueryState>
    </div>
  );
}

function MeetingDays({ meetings, onEdit }: { meetings: Meeting[]; onEdit: (meeting: Meeting) => void }) {
  const days = new Map<string, Meeting[]>();
  for (const meeting of meetings) {
    const day = instituteDate(meeting.starts_at);
    days.set(day, [...(days.get(day) ?? []), meeting]);
  }

  return (
    <div className="flex flex-col gap-6">
      {[...days.entries()].map(([day, list]) => (
        <section key={day} aria-labelledby={`day-${day}`} className="flex flex-col gap-2">
          <h2 id={`day-${day}`} className="text-sm font-semibold text-muted-foreground first-letter:uppercase">
            {formatWeekday(list[0].starts_at)}
          </h2>
          <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">
            {list.map((meeting) => (
              <MeetingRow key={meeting.id} meeting={meeting} onEdit={() => onEdit(meeting)} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function MeetingRow({ meeting: m, onEdit }: { meeting: Meeting; onEdit: () => void }) {
  const { t } = useTranslation();
  const cancel = useCancelMeeting();
  const [calendarFailed, setCalendarFailed] = useState(false);
  const others = m.attendees.map((p) => p.full_name).join(", ");

  async function addToOutlook() {
    setCalendarFailed(false);
    try {
      downloadText("reunion.ics", await fetchMeetingCalendar(m.id), "text/calendar");
    } catch {
      setCalendarFailed(true);
    }
  }

  return (
    <li className="grid gap-x-5 gap-y-3 px-4 py-4 md:grid-cols-12 md:items-center md:px-5">
      <span className="font-heading text-sm font-semibold tabular-nums md:col-span-2">
        {formatTime(m.starts_at)}
        <span className="font-normal text-muted-foreground"> – {formatTime(m.ends_at)}</span>
      </span>
      <div className="grid min-w-0 gap-1 md:col-span-5">
        <span className="font-semibold break-words">{m.title}</span>
        <span className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
          <DoorOpen className="size-4 shrink-0" aria-hidden="true" />
          {m.room_name ?? t("meetings.noRoom")} · {t("meetings.people", { count: m.people })}
        </span>
        <span className="text-sm break-words text-muted-foreground">
          {m.mine ? t("meetings.youOrganise") : t("meetings.organisedBy", { name: m.organizer.full_name })}
          {others && ` · ${t("meetings.with", { names: others })}`}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 md:col-span-5 md:justify-end">
        <Button variant="secondary" onClick={addToOutlook}>
          <CalendarPlus aria-hidden="true" />
          {t("meetings.addToOutlook")}
          <span className="sr-only"> {t("meetings.forMeeting", { title: m.title })}</span>
        </Button>
        {m.teams_url && (
          <a
            href={m.teams_url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", className: "min-h-11 gap-2 px-4" })}
          >
            <Video aria-hidden="true" />
            {t("meetings.joinTeams")}
            <span className="sr-only"> {t("meetings.forMeeting", { title: m.title })}</span>
          </a>
        )}
        {m.mine && (
          <>
            <Button variant="quiet" onClick={onEdit}>
              {t("meetings.edit")}
              <span className="sr-only"> {t("meetings.forMeeting", { title: m.title })}</span>
            </Button>
            <ConfirmButton
              question={t("meetings.cancelQuestion", { title: m.title })}
              confirmLabel={t("meetings.cancelConfirm")}
              pending={cancel.isPending}
              onConfirm={() => cancel.mutate(m.id)}
            >
              {t("meetings.cancel")}
            </ConfirmButton>
          </>
        )}
      </div>
      {(calendarFailed || cancel.isError) && (
        <FieldError role="alert" className="md:col-span-12">
          {t("meetings.actionFailed")}
        </FieldError>
      )}
    </li>
  );
}
