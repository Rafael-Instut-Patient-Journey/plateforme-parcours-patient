import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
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

function mockApi(replies: { due?: object[]; appointments?: object[]; scores?: object[]; pathways?: object[] }) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.endsWith("/auth/me")) return Response.json(ME);
    if (url.includes("/questionnaires/due")) return Response.json(replies.due ?? []);
    if (url.includes("/appointments/mine")) return Response.json(replies.appointments ?? []);
    if (url.includes("/pathways/mine")) return Response.json(replies.pathways ?? []);
    if (url.includes("/scores")) return Response.json(replies.scores ?? []);
    return Response.json([]);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PatientHomePage />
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
    expect(await within(next).findByText(/Avec Sam Exemple/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Voir mes rendez-vous/ })[0]).toHaveAttribute(
      "href",
      "/patient/rendez-vous",
    );
  });

  it("lists the next appointments and leaves cancelled ones out", async () => {
    mockApi({
      appointments: [
        APPOINTMENT,
        { ...APPOINTMENT, id: "a2", professional_name: "Lou Exemple" },
        { ...APPOINTMENT, id: "a3", professional_name: "Kim Exemple", status: "cancelled" },
      ],
    });
    renderPage();
    const next = await screen.findByRole("region", { name: "Votre prochain rendez-vous" });
    expect(await within(next).findByText(/Avec Lou Exemple/)).toBeInTheDocument();
    expect(within(next).queryByText(/Kim Exemple/)).not.toBeInTheDocument();
  });

  it("offers the questionnaire gently when one is due", async () => {
    mockApi({ due: [{ instrument: "quality_of_life", title: "Qualité de vie", questions: [], choices: [] }] });
    renderPage();

    const checkIn = await screen.findByRole("region", { name: "Comment allez-vous ?" });
    expect(within(checkIn).getByRole("link", { name: /Répondre maintenant/ })).toHaveAttribute(
      "href",
      "/patient/questionnaires",
    );
    expect(screen.getByRole("link", { name: /Répondre au questionnaire du mois/ })).toHaveAttribute(
      "href",
      "/patient/questionnaires",
    );
    expect(screen.getByText("Votre questionnaire du mois est disponible, quand vous êtes prêt·e.")).toBeInTheDocument();
  });

  it("shows recorded milestones and only the known care contacts", async () => {
    mockApi({
      appointments: [APPOINTMENT],
      pathways: [
        {
          id: "pw1",
          coordinator_name: "Lou Exemple",
          opened_at: "2030-01-01T10:00:00Z",
          status: "open",
          closed_at: null,
          milestones: [{ kind: "intake", recorded_at: "2030-01-01T10:00:00Z" }],
        },
      ],
    });
    renderPage();
    const pathway = await screen.findByRole("list", { name: "Mon parcours" });
    expect(within(pathway).getByText("Prochain bilan")).toBeInTheDocument();
    const contacts = screen.getByRole("region", { name: "Vos contacts de soins" });
    expect(await within(contacts).findByText("Lou Exemple")).toBeInTheDocument();
    expect(within(contacts).getByText("Sam Exemple")).toBeInTheDocument();
  });

  it("keeps quality-of-life results off the homepage", async () => {
    mockApi({ scores: [{ period: "2030-01", score: 75, change: null }] });
    renderPage();
    await screen.findByRole("heading", { name: "Bonjour, Alex." });
    expect(screen.queryByText("75")).not.toBeInTheDocument();
    expect(vi.mocked(globalThis.fetch).mock.calls.some(([input]) => (input as Request).url.includes("/scores"))).toBe(
      false,
    );
  });

  it("says so when no appointment is planned", async () => {
    mockApi({});
    renderPage();

    expect(await screen.findByText("Aucun rendez-vous prévu pour l’instant.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Écrire à mon équipe" })).toHaveAttribute("href", "/patient/messages");
  });
});
