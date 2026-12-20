import type { UseQueryResult } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import type { Room, RoomSearch } from "../../../api/rooms";
import { Badge } from "@/components/ui/badge";
import { formatTime } from "../../../lib/format";

export const NO_ROOM = "none";
// The best rooms shown first; the rest one tap away.
const FIRST_SHOWN = 3;

type Props = {
  search: UseQueryResult<RoomSearch>;
  people: number;
  chosen: string;
  onChoose: (roomId: string) => void;
  onPickTime: (startsAt: string, roomId: string) => void;
};

/**
 * The room, already chosen: the smallest free room that fits everyone. When none fits, the
 * nearest ways out: another time the same day, a smaller room, or no room.
 */
export function RoomPicker({ search, people, chosen, onChoose, onPickTime }: Props) {
  const { t } = useTranslation();
  const [showAll, setShowAll] = useState(false);
  const data = search.data;
  const fits = data?.fits ?? [];
  const shown = showAll ? fits : fits.slice(0, FIRST_SHOWN);

  return (
    <fieldset className="flex flex-col gap-3" aria-busy={search.isFetching}>
      <legend className="mb-2 text-sm font-medium">{t("meetings.room")}</legend>
      {!data && search.isPending && <p className="text-sm text-muted-foreground">{t("meetings.searching")}</p>}
      {search.isError && <p className="text-sm text-destructive">{t("meetings.searchFailed")}</p>}
      {data && fits.length === 0 && (
        <p role="status" className="rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">
          {t(data.other_times.length > 0 ? "meetings.nothingFits" : "meetings.nothingFitsToday", { count: people })}
        </p>
      )}
      {data && data.other_times.length > 0 && (
        <div className="flex flex-col gap-2">
          <span className="text-sm text-muted-foreground">{t("meetings.otherTimes")}</span>
          <div className="flex flex-wrap gap-2">
            {data.other_times.map((option) => (
              <button
                key={option.starts_at}
                type="button"
                onClick={() => onPickTime(option.starts_at, option.room.id)}
                className="min-h-11 rounded-lg border border-border bg-card px-3 text-sm font-medium hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {t("meetings.timeInRoom", { time: formatTime(option.starts_at), room: option.room.name })}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="grid gap-2 md:grid-cols-2">
        {shown.map((room, index) => (
          <RoomOption key={room.id} room={room} chosen={chosen} onChoose={onChoose}>
            {index === 0 && <Badge variant="success">{t("meetings.best")}</Badge>}
          </RoomOption>
        ))}
        {fits.length === 0 &&
          data?.smaller.map((room) => (
            <RoomOption key={room.id} room={room} chosen={chosen} onChoose={onChoose}>
              <span className="text-sm text-warning">{t("meetings.tooSmall", { count: people })}</span>
            </RoomOption>
          ))}
        <label className={OPTION}>
          <input
            type="radio"
            name="meeting-room"
            className="mt-1 size-4 accent-primary"
            checked={chosen === NO_ROOM}
            onChange={() => onChoose(NO_ROOM)}
          />
          <span className="grid gap-0.5">
            <span className="font-medium">{t("meetings.noRoom")}</span>
            <span className="text-sm text-muted-foreground">{t("meetings.noRoomHint")}</span>
          </span>
        </label>
      </div>
      {fits.length > FIRST_SHOWN && (
        <button
          type="button"
          onClick={() => setShowAll(!showAll)}
          className="min-h-11 self-start text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          {showAll ? t("meetings.fewerRooms") : t("meetings.moreRooms", { count: fits.length - FIRST_SHOWN })}
        </button>
      )}
    </fieldset>
  );
}

const OPTION =
  "flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring";

function RoomOption({
  room,
  chosen,
  onChoose,
  children,
}: {
  room: Room;
  chosen: string;
  onChoose: (id: string) => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <label className={OPTION}>
      <input
        type="radio"
        name="meeting-room"
        className="mt-1 size-4 accent-primary"
        checked={chosen === room.id}
        onChange={() => onChoose(room.id)}
      />
      <span className="grid min-w-0 gap-0.5">
        <span className="flex flex-wrap items-center gap-2 font-medium">
          {room.name}
          {children}
        </span>
        <span className="text-sm text-muted-foreground">
          {t(`rooms.kind.${room.kind}`)} · {t("rooms.capacity", { count: room.capacity })}
        </span>
        {room.equipment && <span className="text-sm break-words text-muted-foreground">{room.equipment}</span>}
      </span>
    </label>
  );
}
