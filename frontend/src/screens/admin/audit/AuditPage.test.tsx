import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AuditPage } from "./AuditPage";

const PATIENT = "11111111-2222-3333-4444-555555555555";

const EVENTS = [
  {
    id: "e1",
    occurred_at: "2030-01-10T09:00:00Z",
    actor_id: "u1",
    actor_name: "Jordan Praticien",
    actor_role: "professional",
    action: "message.read.denied",
    patient_id: PATIENT,
  },
  {
    id: "e2",
    occurred_at: "2030-01-10T08:00:00Z",
    actor_id: "u2",
    actor_name: "Sam Accueil",
    actor_role: "secretary",
    action: "patient.read",
    patient_id: PATIENT,
  },
];

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuditPage />
    </QueryClientProvider>,
  );
}

const PATIENTS = [{ id: PATIENT, first_name: "Alex", last_name: "Synthetic", birth_date: "1970-01-01" }];

function mockApi() {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async (input) =>
      Response.json((input as Request).url.includes("/patients") ? PATIENTS : EVENTS),
    );
}

describe("AuditPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("names each action in plain words, keeps its code, and flags denied attempts", async () => {
    mockApi();
    renderPage();

    expect(await screen.findByText("Jordan Praticien")).toBeInTheDocument();
    expect(screen.getByText("Consultation du dossier patient")).toBeInTheDocument();
    expect(screen.getByText("patient.read")).toBeInTheDocument();
    expect(screen.getAllByText("Refusé")).toHaveLength(1);
    expect(screen.getByText("Lecture des messages").closest("tr")).toHaveAttribute("data-denied", "true");
  });

  it("shows the patient's name instead of their id", async () => {
    mockApi();
    renderPage();

    expect((await screen.findAllByText("Alex Synthetic")).length).toBeGreaterThan(0);
    expect(screen.queryByText(PATIENT)).not.toBeInTheDocument();
  });

  it("shows only denied attempts when asked", async () => {
    mockApi();
    renderPage();
    await screen.findByText("Jordan Praticien");

    await userEvent.click(screen.getByRole("radio", { name: "Tentatives refusées" }));

    expect(screen.getByText("Jordan Praticien")).toBeInTheDocument();
    expect(screen.queryByText("Sam Accueil")).not.toBeInTheDocument();
  });

  it("asks the API for one patient's events", async () => {
    const fetch = mockApi();
    renderPage();
    await screen.findByText("Jordan Praticien");
    await screen.findByRole("option", { name: "SYNTHETIC Alex" });

    await userEvent.selectOptions(screen.getByLabelText("Patient"), PATIENT);

    await vi.waitFor(() => {
      const last = fetch.mock.calls
        .map(([input]) => input as Request)
        .filter((r) => r.url.includes("audit-events"))
        .at(-1);
      expect(last?.url).toContain(`patient_id=${PATIENT}`);
    });
  });
});
