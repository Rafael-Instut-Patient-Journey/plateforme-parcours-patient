import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../../api/core/client";
import { useMe } from "../../../api/identity_access";
import { useBusyAttendees, useCreateMeeting, useUpdateMeeting, type Meeting } from "../../../api/meetings";
import { useRoomSearch } from "../../../api/rooms";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { FieldError } from "@/components/ui/field";
import { formatMinutes } from "../../../lib/format";
import { instituteClock, instituteDate, instituteDateTime, instituteToday, minutesBetween } from "../../../lib/time";
import { AttendeePicker } from "./AttendeePicker";
import { NO_ROOM, RoomPicker } from "./RoomPicker";

const DURATIONS = [15, 30, 45, 60, 90, 120, 180, 240];

/** The next full hour at the Institute, as a time input expects it. */
function nextHour(): string {
  const hour = Number(instituteClock(new Date().toISOString()).slice(0, 2)) + 1;
  return `${String(Math.min(hour, 18)).padStart(2, "0")}:00`;
}

/**
 * Book or change a meeting. People only say what the system can't know (when, who, how many);
 * the best free room is already chosen, with the alternatives a tap away.
 */
export function MeetingForm({ meeting, onDone }: { meeting?: Meeting; onDone: () => void }) {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const create = useCreateMeeting();
  const update = useUpdateMeeting();
  const save = meeting ? update : create;

  const [title, setTitle] = useState(meeting?.title ?? "");
  const [day, setDay] = useState(meeting ? instituteDate(meeting.starts_at) : instituteToday());
  const [start, setStart] = useState(meeting ? instituteClock(meeting.starts_at) : nextHour());
  const [duration, setDuration] = useState(meeting ? minutesBetween(meeting.starts_at, meeting.ends_at) : 60);
  const [attendees, setAttendees] = useState(() => new Set(meeting?.attendees.map((p) => p.id) ?? []));
  // How many people in all: everyone invited and the organiser, unless the organiser says more.
  const [extraPeople, setExtraPeople] = useState(meeting ? meeting.people - meeting.attendees.length - 1 : 0);
  const [room, setRoom] = useState<string | null>(meeting ? (meeting.room_id ?? NO_ROOM) : null);
  const [teamsUrl, setTeamsUrl] = useState(meeting?.teams_url ?? "");

  const counted = attendees.size + 1;
  const people = counted + Math.max(0, extraPeople);
  const startsAt = day && start ? instituteDateTime(day, start) : null;
  const slot = startsAt
    ? { starts_at: startsAt.toISOString(), ends_at: new Date(startsAt.getTime() + duration * 60_000).toISOString() }
    : null;
  const rooms = useRoomSearch(slot && { ...slot, people, meeting_id: meeting?.id });
  const busy = useBusyAttendees(slot && { ...slot, ids: [...attendees], meeting_id: meeting?.id });

  // The person's own choice while it is still free; otherwise the best room that fits.
  const offered = new Set([...(rooms.data?.fits ?? []), ...(rooms.data?.smaller ?? [])].map((r) => r.id));
  const chosen = room === NO_ROOM || (room !== null && offered.has(room)) ? room : (rooms.data?.fits[0]?.id ?? NO_ROOM);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!slot) return;
    const body = {
      title,
      ...slot,
      people,
      attendee_ids: [...attendees],
      room_id: chosen === NO_ROOM ? null : chosen,
      teams_url: teamsUrl,
    };
    const done = { onSuccess: onDone };
    if (meeting) update.mutate({ meetingId: meeting.id, ...body }, done);
    else create.mutate(body, done);
  }

  const busyNames = (busy.data ?? []).map((p) => (p.id === me?.id ? t("meetings.you") : p.full_name));
  const error =
    save.error instanceof ApiError && save.error.status === 409
      ? t("meetings.conflict")
      : save.isError
        ? t("meetings.actionFailed")
        : undefined;
  const durations = DURATIONS.includes(duration) ? DURATIONS : [...DURATIONS, duration].sort((a, b) => a - b);

  return (
    <form
      onSubmit={submit}
      aria-labelledby="meeting-form-title"
      className="flex flex-col gap-6 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
    >
      <h2 id="meeting-form-title" className="text-lg font-semibold tracking-tight">
        {meeting ? t("meetings.editTitle") : t("meetings.new")}
      </h2>
      <TextField
        label={t("meetings.titleLabel")}
        hint={t("meetings.titleHint")}
        required
        maxLength={120}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label={t("meetings.day")}
          type="date"
          required
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
        <TextField
          label={t("meetings.start")}
          type="time"
          step={900}
          required
          value={start}
          onChange={(e) => setStart(e.target.value)}
        />
        <SelectField
          label={t("meetings.duration")}
          value={duration}
          onChange={(e) => setDuration(Number(e.target.value))}
        >
          {durations.map((minutes) => (
            <option key={minutes} value={minutes}>
              {formatMinutes(minutes)}
            </option>
          ))}
        </SelectField>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <AttendeePicker selected={attendees} onChange={setAttendees} known={meeting?.attendees ?? []} meId={me?.id} />
        <div className="flex flex-col gap-4">
          <TextField
            label={t("meetings.peopleLabel")}
            hint={t("meetings.peopleHint", { count: counted })}
            type="number"
            min={counted}
            max={50}
            required
            value={people}
            onChange={(e) => setExtraPeople(Number(e.target.value) - counted)}
          />
          {busyNames.length > 0 && (
            <p role="status" className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
              {t("meetings.busy", { names: busyNames.join(", ") })}
            </p>
          )}
        </div>
      </div>
      <RoomPicker
        search={rooms}
        people={people}
        chosen={chosen}
        onChoose={setRoom}
        onPickTime={(startsAtIso, roomId) => {
          setStart(instituteClock(startsAtIso));
          setRoom(roomId);
        }}
      />
      <TextField
        label={t("meetings.teamsLabel")}
        hint={t("meetings.teamsHint")}
        type="url"
        pattern="https://.*"
        placeholder="https://teams.microsoft.com/…"
        value={teamsUrl}
        onChange={(e) => setTeamsUrl(e.target.value)}
      />
      {error && <FieldError role="alert">{error}</FieldError>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" pending={save.isPending} disabled={!slot}>
          {meeting ? t("meetings.saveChanges") : t("meetings.book")}
        </Button>
        <Button type="button" variant="quiet" onClick={onDone}>
          {t("meetings.close")}
        </Button>
      </div>
    </form>
  );
}
