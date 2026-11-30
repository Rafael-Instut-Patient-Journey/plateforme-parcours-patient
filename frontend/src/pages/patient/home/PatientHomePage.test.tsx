import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { session } from "../../../api/core/session";
import { PatientHomePage } from "./PatientHomePage";

const ME = { id: "u1", email: "p@example.com", full_name: "Alex Synthetic", role: "patient" };
const APPOINTMENT = {
  id: "a1",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  professional_id: "u2",
  professional_name: "Sam Exemple",
  starts_at: "2030-01-10T09:30:00Z",
  ends_at: "2030-01-10T10:15:00Z",
  status: "scheduled",
};

function mockApi(replies: { due?: object[]; appointments?: object[]; scores?: object[] }) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.endsWith("/auth/me")) return Response.json(ME);
    if (url.includes("/questionnaires/due")) return Response.json(replies.due ?? []);
    if (url.includes("/appointments/mine")) return Response.json(replies.appointments ?? []);
    if (url.includes("/scores")) return Response.json(replies.scores ?? []);
    return Response.json([]);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <PatientHomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PatientHomePage", () => {
  beforeEach(() => session.start("test-token"));
  afterEach(() => {
    session.end();
    vi.restoreAllMocks();
  });

  it("greets the patient and shows their next appointment first", async () => {
    mockApi({ appointments: [APPOINTMENT] });
    renderPage();

    expect(await screen.findByRole("heading", { name: "Bonjour, Alex." })).toBeInTheDocument();
    const next = screen.getByRole("region", { name: "Votre prochain rendez-vous" });
    expect(await within(next).findByText(/avec Sam Exemple/)).toBeInTheDocument();
  });

  it("offers the questionnaire gently when one is due", async () => {
    mockApi({ due: [{ instrument: "quality_of_life", title: "Qualité de vie", questions: [], choices: [] }] });
    renderPage();

    expect(await screen.findByRole("link", { name: /Comment allez-vous/ })).toHaveAttribute(
      "href",
      "/patient/questionnaires",
    );
    expect(screen.getByText("Votre questionnaire du mois est disponible, quand vous êtes prêt·e.")).toBeInTheDocument();
  });

  it("says so when no appointment is planned", async () => {
    mockApi({});
    renderPage();

    expect(await screen.findByText("Aucun rendez-vous prévu pour l’instant.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Écrire à mon équipe" })).toHaveAttribute("href", "/patient/messages");
  });
});
