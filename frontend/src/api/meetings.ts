import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type Schemas } from "./core/client";

export type Meeting = Schemas["StaffMeetingOut"];
export type MeetingCreate = Schemas["StaffMeetingCreate"];
export type MeetingUpdate = Schemas["StaffMeetingUpdate"];
export type Person = Schemas["Person"];

const MEETINGS = ["meetings"] as const;

/** Meetings the person organises or is invited to, from `start` to `end` ("2026-12-21"). */
export function useMyMeetings(start: string, end: string) {
  return useQuery({
    queryKey: [...MEETINGS, "mine", start, end],
    queryFn: () => unwrap(api.GET("/api/v1/meetings", { params: { query: { start, end } } })),
  });
}

/** A booking changes rooms as well: both are refreshed. */
function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: MEETINGS });
    void queryClient.invalidateQueries({ queryKey: ["rooms"] });
  };
}

export function useCreateMeeting() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: MeetingCreate) => unwrap(api.POST("/api/v1/meetings", { body })),
    onSettled: refresh,
  });
}

export function useUpdateMeeting() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ meetingId, ...body }: MeetingUpdate & { meetingId: string }) =>
      unwrap(api.PATCH("/api/v1/meetings/{meeting_id}", { params: { path: { meeting_id: meetingId } }, body })),
    onSettled: refresh,
  });
}

export function useCancelMeeting() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (meetingId: string) =>
      unwrap(api.POST("/api/v1/meetings/{meeting_id}/cancel", { params: { path: { meeting_id: meetingId } } })),
    onSettled: refresh,
  });
}

type BusyQuery = { starts_at: string; ends_at: string; ids: string[]; meeting_id?: string };

/** Colleagues (and the organiser) already busy at that time: names only. */
export function useBusyAttendees(query: BusyQuery | null) {
  return useQuery({
    queryKey: [...MEETINGS, "busy", query],
    queryFn: () => unwrap(api.GET("/api/v1/meetings/busy", { params: { query: query! } })),
    enabled: query !== null,
    placeholderData: keepPreviousData,
  });
}

/** The meeting as an iCalendar file, for Outlook. */
export function fetchMeetingCalendar(meetingId: string): Promise<string> {
  return unwrap(
    api.GET("/api/v1/meetings/{meeting_id}/calendar", {
      params: { path: { meeting_id: meetingId } },
      parseAs: "text",
    }),
  ) as Promise<string>;
}
