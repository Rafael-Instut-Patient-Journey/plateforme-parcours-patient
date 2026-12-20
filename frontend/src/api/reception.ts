import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type Schemas } from "./core/client";
import { APPOINTMENTS } from "./scheduling";

export type BoardStatus = Schemas["AppointmentStatus"];

// Arrivals happen all day: keep the board fresh without anyone pressing reload.
const REFRESH_MS = 30_000;

/** A day's appointments, cancelled ones included. Refreshed on its own: arrivals happen all day. */
export function useDayBoard(day: string) {
  return useQuery({
    queryKey: [...APPOINTMENTS, "day", day],
    queryFn: () => unwrap(api.GET("/api/v1/reception/day", { params: { query: { day } } })),
    refetchInterval: REFRESH_MS,
  });
}

export function useChangeStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ appointmentId, status }: { appointmentId: string; status: BoardStatus }) =>
      unwrap(
        api.POST("/api/v1/reception/appointments/{appointment_id}/status", {
          params: { path: { appointment_id: appointmentId } },
          body: { status },
        }),
      ),
    // Refreshed whatever the outcome: a refusal usually means someone else changed it first.
    onSettled: () => queryClient.invalidateQueries({ queryKey: APPOINTMENTS }),
  });
}

/** Patients to phone because they missed appointments lately, most urgent first. */
export function useCallBacks() {
  return useQuery({
    queryKey: [...APPOINTMENTS, "call-backs"],
    queryFn: () => unwrap(api.GET("/api/v1/reception/call-backs")),
  });
}

export type CallOutcome = Schemas["CallOutcome"];
export type FollowUpDecision = Schemas["FollowUpDecision"];

// Calls, flags and decisions: one prefix, so logging a call refreshes every view of it.
const FOLLOW_UP = ["follow-up"] as const;

/** A patient's calls, newest first. */
export function useCallAttempts(patientId: string) {
  return useQuery({
    queryKey: [...FOLLOW_UP, "calls", patientId],
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/reception/patients/{patient_id}/call-attempts", {
          params: { path: { patient_id: patientId } },
        }),
      ),
  });
}

/** Log a call just made. The server stamps the time. */
export function useLogCall() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["CallAttemptCreate"]) => unwrap(api.POST("/api/v1/reception/call-attempts", { body })),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: FOLLOW_UP }),
        queryClient.invalidateQueries({ queryKey: [...APPOINTMENTS, "call-backs"] }),
      ]),
  });
}

/** The coordinator's patients who may be lost to follow-up. */
export function useLostPatients() {
  return useQuery({
    queryKey: [...FOLLOW_UP, "lost"],
    queryFn: () => unwrap(api.GET("/api/v1/reception/lost-to-follow-up")),
  });
}

/** A coordinator confirms a patient is lost to follow-up, or that they are back. */
export function useReviewFollowUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["FollowUpReviewCreate"]) =>
      unwrap(api.POST("/api/v1/reception/follow-up-reviews", { body })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: FOLLOW_UP }),
  });
}

/** Today's code for the QR code on the entrance tablet. Checked again every few minutes, so
 * the code changes on its own when the day does. */
export function useArrivalCode() {
  return useQuery({
    queryKey: ["arrival-code"],
    queryFn: () => unwrap(api.GET("/api/v1/reception/arrival-code")),
    refetchInterval: 5 * 60_000,
  });
}

/** A patient says they've arrived, with the code their phone read at the entrance. */
export function useReportMyArrival() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => unwrap(api.POST("/api/v1/reception/arrivals/mine", { body: { code } })),
    onSettled: () => queryClient.invalidateQueries({ queryKey: APPOINTMENTS }),
  });
}
