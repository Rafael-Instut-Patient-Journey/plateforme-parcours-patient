import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DashboardPage } from "./DashboardPage";

const DASHBOARD = {
  generated_at: "2030-01-10T09:00:00Z",
  min_group_size: 5,
  active_pathways: 16,
  attendance: { since: "2029-12-10", done: 40, no_show: 4, no_show_rate: 9.1 },
  quality_of_life: [],
  satisfaction: { respondents: null, average: null, by_question: [] },
  self_assessment: { pathways: null, by_dimension: [{ dimension: "physical", average_change: 1.2 }] },
  session_satisfaction: { patients: 6, ratings: 7, average: 85.7 },
};

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DashboardPage />
    </QueryClientProvider>,
  );
}

describe("DashboardPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the figures the API returns", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(DASHBOARD));
    renderPage();

    expect(await screen.findByText("16")).toBeInTheDocument();
    expect(screen.getByText("85,7")).toBeInTheDocument();
    expect(screen.getByText("4 absences récentes")).toBeInTheDocument();
  });

  it("presents a withheld figure as hidden with its reason, never as a number", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(DASHBOARD));
    renderPage();
    await screen.findByText("16");

    const satisfaction = screen.getByText("Satisfaction").closest("div");
    expect(satisfaction).toHaveTextContent("Masqué");
    expect(satisfaction).toHaveTextContent("Moins de 5 patients");
    expect(screen.getAllByText("Masqué").length).toBeGreaterThanOrEqual(2);
  });
});
