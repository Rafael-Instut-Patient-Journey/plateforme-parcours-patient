import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type Schemas } from "./core/client";

export type Room = Schemas["RoomOut"];
export type RoomKind = Schemas["RoomKind"];
export type RoomDay = Schemas["RoomDay"];
export type Placement = Schemas["Placement"];
export const ROOM_KINDS: readonly RoomKind[] = ["consultation", "movement", "group", "other"];

const ROOMS = ["rooms"] as const;

/** The catalogue, rooms in use first. */
export function useRooms() {
  return useQuery({ queryKey: [...ROOMS, "list"], queryFn: () => unwrap(api.GET("/api/v1/rooms")) });
}

export function useCreateRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["RoomCreate"]) => unwrap(api.POST("/api/v1/rooms", { body })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ROOMS }),
  });
}

export function useUpdateRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ roomId, ...body }: Schemas["RoomUpdate"] & { roomId: string }) =>
      unwrap(api.PATCH("/api/v1/rooms/{room_id}", { params: { path: { room_id: roomId } }, body })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ROOMS }),
  });
}

export function useDisciplineNeeds() {
  return useQuery({
    queryKey: [...ROOMS, "needs"],
    queryFn: () => unwrap(api.GET("/api/v1/rooms/discipline-needs")),
  });
}

export function useSetDisciplineNeed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["DisciplineNeedSet"]) => unwrap(api.POST("/api/v1/rooms/discipline-needs", { body })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ROOMS }),
  });
}

/** A day's on-site appointments and group sessions with their rooms. */
export function useRoomDay(day: string) {
  return useQuery({
    queryKey: [...ROOMS, "day", day],
    queryFn: () => unwrap(api.GET("/api/v1/rooms/days/{day}", { params: { path: { day } } })),
  });
}

/** Propose rooms for everything unplaced, or confirm the day's proposals. */
export function useRoomDayAction(day: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: "propose" | "confirm") =>
      action === "propose"
        ? unwrap(api.POST("/api/v1/rooms/days/{day}/propose", { params: { path: { day } } }))
        : unwrap(api.POST("/api/v1/rooms/days/{day}/confirm", { params: { path: { day } } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ROOMS }),
  });
}

/** Put one appointment or session in a room (confirmed), or take it out (`roomId` empty). */
export function useChooseRoom() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ placement, roomId }: { placement: Placement; roomId: string }) =>
      roomId
        ? unwrap(
            api.POST("/api/v1/rooms/bookings", {
              body: {
                appointment_id: placement.appointment_id,
                group_session_id: placement.group_session_id,
                room_id: roomId,
              },
            }),
          )
        : unwrap(
            api.DELETE("/api/v1/rooms/bookings/{booking_id}", {
              params: { path: { booking_id: placement.booking_id ?? "" } },
            }),
          ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ROOMS }),
  });
}

/** Confirmed rooms of these appointments, by appointment id. Empty until there are ids. */
export function useAppointmentRooms(appointmentIds: string[]) {
  const ids = [...new Set(appointmentIds)].sort();
  const query = useQuery({
    queryKey: [...ROOMS, "appointments", ids],
    queryFn: () => unwrap(api.GET("/api/v1/rooms/appointments", { params: { query: { ids } } })),
    enabled: ids.length > 0,
  });
  return new Map((query.data ?? []).map((r) => [r.appointment_id, r.room_name]));
}

export type RoomSearch = Schemas["RoomSearch"];
type RoomSearchQuery = { starts_at: string; ends_at: string; people: number; meeting_id?: string };

/** Free rooms for a time and a number of people, best first, with alternatives when none fits. */
export function useRoomSearch(query: RoomSearchQuery | null) {
  return useQuery({
    queryKey: [...ROOMS, "available", query],
    queryFn: () => unwrap(api.GET("/api/v1/rooms/available", { params: { query: query! } })),
    enabled: query !== null,
    placeholderData: keepPreviousData,
  });
}
