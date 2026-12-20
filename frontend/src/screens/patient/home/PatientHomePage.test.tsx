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

function mockApi(replies: {
  due?: object[];
  appointments?: object[];
  groups?: object[];
  scores?: object[];
  pathways?: object[];
  milestones?: object[];
}) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.endsWith("/auth/me")) return Response.json(ME);
    if (url.includes("/questionnaires/due")) return Response.json(replies.due ?? []);
    if (url.includes("/questionnaires/milestones/mine")) return Response.json(replies.milestones ?? []);
    if (url.includes("/appointments/mine")) return Response.json(replies.appointments ?? []);
    if (url.includes("/group-sessions/mine")) return Response.json(replies.groups ?? []);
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

  it("greets the patient and shows their next appointment first, as a meeting with someone", async () => {
    mockApi({ appointments: [APPOINTMENT] });
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Bonjour Alex, comment allez\u2011vous\u202f?" }),
    ).toBeInTheDocument();
    const next = await screen.findByRole("region", { name: "Votre prochain rendez-vous" });
    expect(within(next).getByText("Rendez-vous individuel")).toBeInTheDocument();
    expect(within(next).getByText("Sam Exemple")).toBeInTheDocument();
    expect(within(next).getByText("Votre praticien·ne")).toBeInTheDocument();
    expect(within(next).getByRole("link", { name: /Voir le rendez-vous/ })).toHaveAttribute(
      "href",
      "/patient/rendez-vous#rdv-a1",
    );
    expect(within(next).getByRole("link", { name: /Écrire à mon équipe/ })).toHaveAttribute(
      "href",
      "/patient/messages",
    );
    expect(screen.getAllByRole("link", { name: /Voir mes rendez-vous/ })[0]).toHaveAttribute(
      "href",
      "/patient/rendez-vous",
    );
  });

  it("skips a cancelled appointment and lists what follows the next one", async () => {
    mockApi({
      appointments: [
        { ...APPOINTMENT, id: "a0", professional_name: "Kim Exemple", status: "cancelled" },
        APPOINTMENT,
        { ...APPOINTMENT, id: "a2", professional_name: "Lou Exemple", starts_at: "2030-01-11T09:30:00Z" },
      ],
    });
    renderPage();

    const next = await screen.findByRole("region", { name: "Votre prochain rendez-vous" });
    expect(within(next).getByText("Sam Exemple")).toBeInTheDocument();
    expect(within(next).queryByText("Kim Exemple")).not.toBeInTheDocument();
    const calendar = screen.getByRole("region", { name: "Mes deux semaines" });
    expect(within(calendar).getByText("Avec Lou Exemple")).toBeInTheDocument();
    expect(within(calendar).queryByText(/Kim Exemple/)).not.toBeInTheDocument();
  });

  it("shows a group class as the next encounter when it comes first, titled by the class", async () => {
    mockApi({
      appointments: [APPOINTMENT],
      groups: [
        {
          id: "g1",
          professional_id: "u3",
          professional_name: "Jordan Coach",
          title: "Yoga doux",
          starts_at: "2030-01-09T17:00:00Z",
          ends_at: "2030-01-09T18:00:00Z",
          capacity: 12,
          enrolled: 5,
          status: "scheduled",
        },
      ],
    });
    renderPage();

    const next = await screen.findByRole("region", { name: "Votre prochain rendez-vous" });
    expect(await within(next).findByText("Yoga doux")).toBeInTheDocument();
    expect(within(next).getByText("Séance collective")).toBeInTheDocument();
    expect(within(next).getByText("Anime la séance")).toBeInTheDocument();
  });

  it("offers the questionnaire gently when one is due", async () => {
    mockApi({ due: [{ instrument: "quality_of_life", title: "Qualité de vie", questions: [], choices: [] }] });
    renderPage();

    const checkIn = await screen.findByRole("region", { name: "Votre questionnaire vous attend" });
    expect(within(checkIn).getByRole("link", { name: /Répondre maintenant/ })).toHaveAttribute(
      "href",
      "/patient/questionnaires",
    );
  });

  it("says when the next questionnaire comes, at which milestone, instead of next month", async () => {
    mockApi({
      milestones: [
        { milestone: "intake", planned_on: "2030-01-07", opens_on: "2029-12-31", status: "answered" },
        { milestone: "review", planned_on: "2030-04-08", opens_on: "2030-04-01", status: "upcoming" },
        { milestone: "final", planned_on: "2030-07-08", opens_on: "2030-07-01", status: "upcoming" },
      ],
    });
    renderPage();

    const checkIn = await screen.findByRole("region", { name: "Questionnaire rempli" });
    expect(
      await within(checkIn).findByText("Le prochain arrivera au bilan de suivi, vers le 8 avril 2030."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/mois prochain/)).not.toBeInTheDocument();
  });

  it("says the last questionnaire is done once the final review is answered", async () => {
    mockApi({
      milestones: [
        { milestone: "intake", planned_on: "2030-01-07", opens_on: "2029-12-31", status: "answered" },
        { milestone: "review", planned_on: "2030-04-08", opens_on: "2030-04-01", status: "answered" },
        { milestone: "final", planned_on: "2030-07-08", opens_on: "2030-07-01", status: "answered" },
      ],
    });
    renderPage();

    const checkIn = await screen.findByRole("region", { name: "Questionnaire rempli" });
    expect(
      within(checkIn).getByText("Merci ! C’était le dernier questionnaire de votre parcours."),
    ).toBeInTheDocument();
  });

  it("promises nothing when no pathway plans a questionnaire", async () => {
    mockApi({});
    renderPage();

    expect(await screen.findByRole("region", { name: "Pas de questionnaire en ce moment" })).toBeInTheDocument();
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
    const pathway = await screen.findByRole("list", { name: "Les étapes de votre parcours" });
    expect(within(pathway).getByText("Prochain bilan")).toBeInTheDocument();
    expect(within(pathway).getByText("À venir")).toBeInTheDocument();
    const contacts = screen.getByRole("region", { name: "Vos contacts de soins" });
    expect(await within(contacts).findByText("Lou Exemple")).toBeInTheDocument();
    expect(within(contacts).getByText("Sam Exemple")).toBeInTheDocument();
  });

  it("lists someone who is both coordinator and practitioner once, with both roles", async () => {
    mockApi({
      appointments: [{ ...APPOINTMENT, professional_name: "Lou Exemple" }],
      pathways: [
        {
          id: "pw1",
          coordinator_name: "Lou Exemple",
          opened_at: "2030-01-01T10:00:00Z",
          status: "open",
          closed_at: null,
          milestones: [],
        },
      ],
    });
    renderPage();

    const contacts = await screen.findByRole("region", { name: "Vos contacts de soins" });
    expect(await within(contacts).findAllByText("Lou Exemple")).toHaveLength(1);
    expect(within(contacts).getByText("Votre coordinateur·rice · Votre praticien·ne")).toBeInTheDocument();
  });

  it("keeps quality-of-life results off the homepage", async () => {
    mockApi({ scores: [{ period: "2030-01", score: 75, change: null }] });
    renderPage();
    await screen.findByRole("heading", { name: "Bonjour Alex, comment allez\u2011vous\u202f?" });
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
