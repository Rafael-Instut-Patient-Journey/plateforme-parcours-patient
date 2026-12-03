import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api, unwrap, type Schemas } from "./core/client";

type PatientRecord = Schemas["PatientDetail"] | Schemas["PatientAdministrative"];

export const PATIENTS = ["patients"] as const;

/** Patients the person may list. `unassigned`: a coordinator's patients with no coordinator yet. */
export function usePatients(search: string, unassigned = false) {
  return useQuery({
    queryKey: [...PATIENTS, "list", search, unassigned],
    queryFn: () =>
      unwrap(api.GET("/api/v1/patients", { params: { query: { search: search || undefined, unassigned } } })),
    // Keep showing the previous results while the next search loads, instead of flashing.
    placeholderData: keepPreviousData,
  });
}

export function usePatient(patientId: string) {
  return useQuery({
    queryKey: [...PATIENTS, patientId],
    queryFn: () => unwrap(api.GET("/api/v1/patients/{patient_id}", { params: { path: { patient_id: patientId } } })),
  });
}

/** True when the record includes clinical data, i.e. the person is in the patient's care team. */
export function isDetail(patient: PatientRecord): patient is Schemas["PatientDetail"] {
  return "medical_summary" in patient;
}

export function useRegisterPatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["PatientCreate"]) => unwrap(api.POST("/api/v1/patients", { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: PATIENTS }),
  });
}

/** Corrections to the administrative record. Only the fields sent change. */
export function useUpdatePatient(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["PatientUpdate"]) =>
      unwrap(api.PATCH("/api/v1/patients/{patient_id}", { params: { path: { patient_id: patientId } }, body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: PATIENTS }),
  });
}

export type ClinicalProfile = Schemas["ClinicalProfileOut"];
export type ClinicalProfileInput = Schemas["ClinicalProfileIn"];

/** Disease, treatments, social life and habits. The patient and their care team only. */
export function useClinicalProfile(patientId: string, enabled = true) {
  return useQuery({
    queryKey: [...PATIENTS, patientId, "clinical"],
    queryFn: () =>
      unwrap(
        api.GET("/api/v1/patients/{patient_id}/clinical-profile", { params: { path: { patient_id: patientId } } }),
      ),
    enabled,
  });
}

/** The care team saves the whole profile at once; treatments replace the previous list. */
export function useSaveClinicalProfile(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ClinicalProfileInput) =>
      unwrap(
        api.PUT("/api/v1/patients/{patient_id}/clinical-profile", {
          params: { path: { patient_id: patientId } },
          body,
        }),
      ),
    onSuccess: (saved) => queryClient.setQueryData([...PATIENTS, patientId, "clinical"], saved),
  });
}

export type EntryRequest = Schemas["EntryRequestOut"];
export type EntryStatus = Schemas["EntryStatus"];
export type EntryRoute = Schemas["EntryRoute"];
export type Charter = Schemas["CharterOut"];
export type CharterInput = Schemas["CharterRecordCreate"];

const ENTRY_REQUESTS = [...PATIENTS, "entry-requests"] as const;

/** Requests to join the Institute: in progress, and those closed lately. Reception and coordinators. */
export function useEntryRequests() {
  return useQuery({
    queryKey: ENTRY_REQUESTS,
    queryFn: () => unwrap(api.GET("/api/v1/patients/entry-requests")),
  });
}

/** Reception records a request that has just arrived, for an already registered patient. */
export function useCreateEntryRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: Schemas["EntryRequestCreate"]) => unwrap(api.POST("/api/v1/patients/entry-requests", { body })),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ENTRY_REQUESTS }),
  });
}

/** Move a request one step on; the API refuses any step not in its allowed flow. */
export function useChangeEntryStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, ...body }: Schemas["EntryStatusChange"] & { requestId: string }) =>
      unwrap(
        api.POST("/api/v1/patients/entry-requests/{request_id}/status", {
          params: { path: { request_id: requestId } },
          body,
        }),
      ),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ENTRY_REQUESTS }),
  });
}

/** The patient charter and its consents, with every earlier record. Reception, the patient and their care team. */
export function useCharter(patientId: string) {
  return useQuery({
    queryKey: [...PATIENTS, patientId, "charter"],
    queryFn: () =>
      unwrap(api.GET("/api/v1/patients/{patient_id}/charter", { params: { path: { patient_id: patientId } } })),
  });
}

/** Reception records the signed charter, or a changed consent: a new record, the old ones stay. */
export function useRecordCharter(patientId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CharterInput) =>
      unwrap(api.POST("/api/v1/patients/{patient_id}/charter", { params: { path: { patient_id: patientId } }, body })),
    onSuccess: (saved) => queryClient.setQueryData([...PATIENTS, patientId, "charter"], saved),
  });
}

/** The signed-in patient's own consents, read-only. */
export function useMyCharter() {
  return useQuery({
    queryKey: [...PATIENTS, "me", "charter"],
    queryFn: () => unwrap(api.GET("/api/v1/patients/me/charter")),
  });
}
