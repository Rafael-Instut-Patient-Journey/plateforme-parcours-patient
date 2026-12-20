import { useTranslation } from "react-i18next";

import { ApiError } from "../../../api/core/client";
import { useChooseRoom, useRoomDay, useRoomDayAction, type Placement, type Room } from "../../../api/rooms";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";
import { formatTime } from "../../../lib/format";

/** The day's on-site appointments and group sessions, each with its room or "to place". */
export function RoomDayPlan({ day, onDayChange }: { day: string; onDayChange: (day: string) => void }) {
  const { t } = useTranslation();
  const plan = useRoomDay(day);
  const action = useRoomDayAction(day);
  // Meetings hold their room already: only appointments and sessions are placed here.
  const list = (plan.data?.placements ?? []).filter((p) => !p.meeting_id);
  const toPlace = list.filter((p) => !p.room_id).length;
  const proposed = list.filter((p) => p.status === "proposed").length;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end gap-3">
        <TextField
          className="w-auto"
          label={t("rooms.day")}
          type="date"
          required
          value={day}
          onChange={(event) => event.target.value && onDayChange(event.target.value)}
        />
        <Button
          variant="secondary"
          pending={action.isPending && action.variables === "propose"}
          disabled={action.isPending || toPlace === 0}
          onClick={() => action.mutate("propose")}
        >
          {t("rooms.propose")}
        </Button>
        <Button
          pending={action.isPending && action.variables === "confirm"}
          disabled={action.isPending || proposed === 0}
          onClick={() => action.mutate("confirm")}
        >
          {t("rooms.confirmAll", { count: proposed })}
        </Button>
      </div>
      {action.isError && <FieldError role="alert">{t("rooms.actionFailed")}</FieldError>}
      <QueryState
        query={plan}
        empty={{
          isEmpty: (data) => data.placements.length === 0,
          title: t("rooms.emptyDay"),
          children: <p>{t("rooms.emptyDayHint")}</p>,
        }}
      >
        {(data) => (
          <section className="overflow-hidden rounded-card border border-border bg-card shadow-card">
            <p className="border-b border-border bg-muted/60 px-4 py-3 text-sm md:px-5" role="status">
              {data.rooms.length === 0
                ? t("rooms.noRooms")
                : t("rooms.summary", { placed: list.length - toPlace, total: list.length, toPlace, proposed })}
            </p>
            <ul className="divide-y divide-border">
              {data.placements.map((placement) =>
                placement.meeting_id ? (
                  <MeetingRow key={placement.meeting_id} placement={placement} />
                ) : (
                  <PlacementRow
                    key={placement.appointment_id ?? placement.group_session_id}
                    placement={placement}
                    rooms={data.rooms.filter((r) => r.active)}
                  />
                ),
              )}
            </ul>
          </section>
        )}
      </QueryState>
    </div>
  );
}

/** A staff meeting: its organiser booked the room, so it is shown, not placed. */
function MeetingRow({ placement: p }: { placement: Placement }) {
  const { t } = useTranslation();
  return (
    <li className="grid gap-x-5 gap-y-2 bg-muted/30 px-4 py-3.5 md:grid-cols-12 md:items-center md:px-5">
      <span className="font-heading text-sm font-semibold tabular-nums md:col-span-2">
        {formatTime(p.starts_at)}
        <span className="font-normal text-muted-foreground"> – {formatTime(p.ends_at)}</span>
      </span>
      <div className="grid min-w-0 gap-0.5 md:col-span-4">
        <span className="font-semibold">{t("rooms.meeting")}</span>
        <span className="text-sm text-muted-foreground">
          {t("meetings.organisedBy", { name: p.professional_name })}
        </span>
      </div>
      <span className="text-sm md:col-span-4">{p.room_name}</span>
      <div className="md:col-span-2 md:justify-self-end">
        <Badge variant="neutral">{t("rooms.status.booked")}</Badge>
      </div>
    </li>
  );
}

function PlacementRow({ placement: p, rooms }: { placement: Placement; rooms: Room[] }) {
  const { t } = useTranslation();
  const choose = useChooseRoom();
  // Rooms of the kind needed first: the others stay possible, staff know the building.
  const sorted = [...rooms].sort((a, b) => Number(b.kind === p.needs) - Number(a.kind === p.needs));
  const error =
    choose.error instanceof ApiError && choose.error.status === 409
      ? t("rooms.taken")
      : choose.isError
        ? t("rooms.actionFailed")
        : undefined;

  return (
    <li className="grid gap-x-5 gap-y-2 px-4 py-3.5 md:grid-cols-12 md:items-center md:px-5">
      <span className="font-heading text-sm font-semibold tabular-nums md:col-span-2">
        {formatTime(p.starts_at)}
        <span className="font-normal text-muted-foreground"> – {formatTime(p.ends_at)}</span>
      </span>
      <div className="grid min-w-0 gap-0.5 md:col-span-4">
        <span className="flex flex-wrap items-center gap-2 font-semibold break-words">
          {p.title}
          {p.group_session_id && <Badge variant="tag">{t("rooms.group")}</Badge>}
        </span>
        <span className="text-sm text-muted-foreground">
          {t("board.with", { name: p.professional_name })} · {t(`rooms.kind.${p.needs}`)}
        </span>
      </div>
      <div className="grid gap-1 md:col-span-4">
        {/* The row already says whose appointment it is: the label is for screen readers. */}
        <SelectField
          className="[&>label]:sr-only"
          label={t("rooms.roomFor", { name: p.title, time: formatTime(p.starts_at) })}
          value={p.room_id ?? ""}
          disabled={choose.isPending}
          onChange={(event) => choose.mutate({ placement: p, roomId: event.target.value })}
        >
          <option value="">{t("rooms.toPlace")}</option>
          {sorted.map((room) => (
            <option key={room.id} value={room.id}>
              {room.name} · {t(`rooms.kind.${room.kind}`)}
            </option>
          ))}
        </SelectField>
        {error && <FieldError role="alert">{error}</FieldError>}
      </div>
      <div className="md:col-span-2 md:justify-self-end">
        {p.status === "confirmed" ? (
          <Badge variant="success">{t("rooms.status.confirmed")}</Badge>
        ) : p.status === "proposed" ? (
          <Badge variant="info">{t("rooms.status.proposed")}</Badge>
        ) : (
          <Badge variant="warning">{t("rooms.status.toPlace")}</Badge>
        )}
      </div>
    </li>
  );
}
