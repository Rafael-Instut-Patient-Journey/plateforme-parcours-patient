import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PatientPathwayPage } from "./PatientPathwayPage";

const MILESTONE = {
  kind: "intake",
  recorded_at: "2030-01-01T10:00:00Z",
  physical: 1,
  psychological: 2,
  emotional: 3,
  sexual: 2,
  socio_professional: 1,
  symptoms: [{ name: "Fatigue", intensity: 6 }],
  goals: "Marcher chaque jour",
  plan: "Activité physique adaptée",
  goal_codes: [],
  discipline_codes: [],
};

function renderWith(pathways: object[]) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(pathways));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PatientPathwayPage />
    </QueryClientProvider>,
  );
}

describe("PatientPathwayPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows where the patient is, who coordinates, then each assessment in their words", async () => {
    renderWith([
      {
        id: "pw1",
        coordinator_name: "Lou Exemple",
        status: "open",
        opened_at: "2030-01-01T10:00:00Z",
        closed_at: null,
        milestones: [MILESTONE],
      },
    ]);

    const steps = await screen.findByRole("list", { name: "Les étapes de votre parcours" });
    expect(within(steps).getByText("Prochain bilan")).toBeInTheDocument();
    expect(screen.getByText("Lou Exemple")).toBeInTheDocument();
    const assessment = screen.getByRole("article");
    expect(within(assessment).getByRole("heading", { name: "Premier bilan" })).toBeInTheDocument();
    expect(within(assessment).getByText("Marcher chaque jour")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Votre auto-évaluation" })).toBeInTheDocument();
  });

  it("says when the pathway hasn't started", async () => {
    renderWith([]);

    expect(await screen.findByText("Votre parcours n’a pas encore commencé.")).toBeInTheDocument();
  });
});
