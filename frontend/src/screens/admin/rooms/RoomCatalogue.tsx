import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { ApiError } from "../../../api/core/client";
import { useCareStaff } from "../../../api/care_team";
import {
  ROOM_KINDS,
  useCreateRoom,
  useDisciplineNeeds,
  useRooms,
  useSetDisciplineNeed,
  useUpdateRoom,
  type Room,
  type RoomKind,
} from "../../../api/rooms";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { SelectField } from "../../../components/forms/SelectField";
import { TextField } from "../../../components/forms/TextField";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";

/** The Institute's rooms, adding one, and the kind of room each discipline needs. */
export function RoomCatalogue() {
  const { t } = useTranslation();
  const rooms = useRooms();

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section
        className="flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6 lg:col-span-7"
        aria-labelledby="rooms-list-title"
      >
        <h2 id="rooms-list-title" className="text-lg font-semibold tracking-tight">
          {t("rooms.catalogueTitle")}
        </h2>
        <QueryState query={rooms} empty={{ isEmpty: (list) => list.length === 0, title: t("rooms.noRoomsYet") }}>
          {(list) => (
            <ul className="divide-y divide-border">
              {list.map((room) => (
                <RoomRow key={room.id} room={room} />
              ))}
            </ul>
          )}
        </QueryState>
        <NewRoomForm />
      </section>
      <DisciplineNeeds />
    </div>
  );
}

function RoomRow({ room }: { room: Room }) {
  const { t } = useTranslation();
  const update = useUpdateRoom();
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
      <div className="grid min-w-0 flex-1 basis-56 gap-0.5">
        <span className="flex flex-wrap items-center gap-2 font-semibold">
          {room.name}
          {!room.active && <Badge variant="neutral">{t("rooms.inactive")}</Badge>}
        </span>
        <span className="text-sm text-muted-foreground">
          {t(`rooms.kind.${room.kind}`)} · {t("rooms.capacity", { count: room.capacity })}
          {room.equipment && ` · ${room.equipment}`}
        </span>
        {update.isError && <FieldError role="alert">{t("rooms.actionFailed")}</FieldError>}
      </div>
      {room.active ? (
        // Bookings to come are given up: worth a second look before it happens.
        <ConfirmButton
          question={t("rooms.retireQuestion", { name: room.name })}
          confirmLabel={t("rooms.retireConfirm")}
          pending={update.isPending}
          onConfirm={() => update.mutate({ roomId: room.id, active: false })}
        >
          {t("rooms.retire")}
          <span className="sr-only"> · {room.name}</span>
        </ConfirmButton>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          className="max-lg:h-11"
          pending={update.isPending}
          onClick={() => update.mutate({ roomId: room.id, active: true })}
        >
          {t("rooms.reopen")}
          <span className="sr-only"> · {room.name}</span>
        </Button>
      )}
    </li>
  );
}

function NewRoomForm() {
  const { t } = useTranslation();
  const create = useCreateRoom();
  const [name, setName] = useState("");
  const [kind, setKind] = useState<RoomKind>("consultation");
  const [capacity, setCapacity] = useState(1);
  const [equipment, setEquipment] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    create.mutate(
      { name, kind, capacity, equipment },
      {
        onSuccess: () => {
          setName("");
          setEquipment("");
          setCapacity(1);
        },
      },
    );
  }

  const error =
    create.error instanceof ApiError && create.error.status === 409
      ? t("rooms.nameTaken")
      : create.isError
        ? t("rooms.actionFailed")
        : undefined;

  return (
    <form className="flex flex-col gap-4 border-t border-border pt-4" onSubmit={submit}>
      <h3 className="text-sm font-semibold">{t("rooms.add")}</h3>
      <div className="flex flex-wrap gap-4 *:flex-1 *:basis-40">
        <TextField
          label={t("rooms.name")}
          required
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <SelectField
          label={t("rooms.kindLabel")}
          value={kind}
          onChange={(event) => setKind(event.target.value as RoomKind)}
        >
          {ROOM_KINDS.map((option) => (
            <option key={option} value={option}>
              {t(`rooms.kind.${option}`)}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t("rooms.capacityLabel")}
          type="number"
          min={1}
          max={50}
          required
          value={capacity}
          onChange={(event) => setCapacity(Number(event.target.value))}
        />
      </div>
      <TextField
        label={t("rooms.equipment")}
        hint={t("rooms.equipmentHint")}
        maxLength={280}
        value={equipment}
        onChange={(event) => setEquipment(event.target.value)}
      />
      {error && <FieldError role="alert">{error}</FieldError>}
      <div>
        <Button type="submit" variant="secondary" pending={create.isPending}>
          {t("rooms.addSubmit")}
        </Button>
      </div>
    </form>
  );
}

/** One line per discipline of the care staff, with the kind of room it is placed in. */
function DisciplineNeeds() {
  const { t } = useTranslation();
  const staff = useCareStaff();
  const needs = useDisciplineNeeds();
  const set = useSetDisciplineNeed();
  const disciplines = [...new Set((staff.data ?? []).map((s) => s.discipline).filter((d): d is string => !!d))].sort();
  const current = new Map((needs.data ?? []).map((n) => [n.discipline, n.kind]));

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6 lg:col-span-5"
      aria-labelledby="needs-title"
    >
      <div className="flex flex-col gap-1">
        <h2 id="needs-title" className="text-lg font-semibold tracking-tight">
          {t("rooms.needsTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("rooms.needsIntro")}</p>
      </div>
      <QueryState query={staff} empty={{ isEmpty: () => disciplines.length === 0, title: t("rooms.noDisciplines") }}>
        {() => (
          <div className="flex flex-col gap-3">
            {disciplines.map((discipline) => (
              <SelectField
                key={discipline}
                label={discipline}
                value={current.get(discipline) ?? "consultation"}
                disabled={set.isPending}
                onChange={(event) => set.mutate({ discipline, kind: event.target.value as RoomKind })}
              >
                {ROOM_KINDS.map((option) => (
                  <option key={option} value={option}>
                    {t(`rooms.kind.${option}`)}
                  </option>
                ))}
              </SelectField>
            ))}
            {set.isError && <FieldError role="alert">{t("rooms.actionFailed")}</FieldError>}
          </div>
        )}
      </QueryState>
    </section>
  );
}
