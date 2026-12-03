import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { session } from "../../../api/core/session";
import { PatientQuestionnairesPage } from "./PatientQuestionnairesPage";

const MILESTONES = [
  { milestone: "intake", planned_on: "2030-01-07", opens_on: "2029-12-31", status: "answered" },
  { milestone: "review", planned_on: "2030-04-08", opens_on: "2030-04-01", status: "upcoming" },
  { milestone: "final", planned_on: "2030-07-08", opens_on: "2030-07-01", status: "upcoming" },
];

function mockApi(replies: { due?: object[]; scores?: object[]; milestones?: object[] }) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.includes("/questionnaires/due")) return Response.json(replies.due ?? []);
    if (url.includes("/questionnaires/milestones/mine")) return Response.json(replies.milestones ?? []);
    if (url.includes("/questionnaires/scores/mine")) return Response.json(replies.scores ?? []);
    return Response.json([]);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PatientQuestionnairesPage />
    </QueryClientProvider>,
  );
}

describe("PatientQuestionnairesPage", () => {
  beforeEach(() => session.start("test-token"));
  afterEach(() => {
    session.end();
    vi.restoreAllMocks();
  });

  it("says the next questionnaire comes at the mid-pathway review, with its date", async () => {
    mockApi({ milestones: MILESTONES });
    renderPage();

    expect(
      await screen.findByText("Le prochain arrivera au bilan à mi-parcours, vers le 8 avril 2030."),
    ).toBeInTheDocument();
  });

  it("lists the three milestone questionnaires and where each stands", async () => {
    mockApi({ milestones: MILESTONES });
    renderPage();

    const schedule = await screen.findByRole("region", { name: "Vos trois bilans" });
    const stops = within(schedule).getAllByRole("listitem");
    expect(stops.map((stop) => stop.textContent)).toEqual([
      "Premier bilanvers le 7 janvier 2030Rempli",
      "Bilan à mi-parcoursvers le 8 avril 2030À venir",
      "Bilan finalvers le 8 juillet 2030À venir",
    ]);
  });

  it("labels results by milestone, and earlier monthly answers by their month", async () => {
    mockApi({
      scores: [
        { id: "s0", period: "2029-12", milestone: null, score: 45, change: null, submitted_at: "2029-12-10T09:00:00Z" },
        {
          id: "s1",
          period: "2030-01",
          milestone: "intake",
          score: 50,
          change: 5,
          submitted_at: "2030-01-07T09:00:00Z",
        },
        {
          id: "s2",
          period: "2030-04",
          milestone: "review",
          score: 62.5,
          change: 12.5,
          submitted_at: "2030-04-08T09:00:00Z",
        },
      ],
    });
    renderPage();

    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getAllByRole("cell")[0].textContent)).toEqual([
      "Bilan à mi-parcours",
      "Premier bilan",
      "décembre 2029",
    ]);
  });

  it("shows no schedule without an open pathway", async () => {
    mockApi({});
    renderPage();

    expect(await screen.findByText("Aucun questionnaire à remplir pour le moment.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Vos trois bilans" })).not.toBeInTheDocument();
  });
});
