import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LedPathwaysPage } from "./LedPathwaysPage";

const PATHWAYS = [
  {
    id: "a",
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    opened_at: "2029-06-01T09:00:00Z",
    next_milestone: "final",
    next_due_on: "2099-03-01",
  },
  {
    id: "b",
    patient_id: "p2",
    patient_name: "Sam Exemple",
    opened_at: "2029-09-01T09:00:00Z",
    next_milestone: "review",
    next_due_on: "2020-01-01",
  },
  {
    id: "c",
    patient_id: "p3",
    patient_name: "Lou Fictif",
    opened_at: "2029-01-01T09:00:00Z",
    next_milestone: null,
    next_due_on: null,
  },
];

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <LedPathwaysPage />
    </QueryClientProvider>,
  );
}

describe("LedPathwaysPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists the pathways with the next review due first, each linking to the pathway in the patient's file", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(PATHWAYS));
    renderPage();

    const links = await screen.findAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["Sam Exemple", "Alex Synthetic", "Lou Fictif"]);
    expect(links[0]).toHaveAttribute("href", "/pro/patients/p2#parcours");
  });

  it("marks a review whose date has passed as late, and a finished one as done", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(PATHWAYS));
    renderPage();

    expect(await screen.findAllByText("En retard")).toHaveLength(1);
    expect(screen.getByText("Tous les bilans sont faits")).toBeInTheDocument();
  });
});
