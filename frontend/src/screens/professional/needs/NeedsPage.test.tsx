import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NeedsPage } from "./NeedsPage";

const NEEDS = [
  {
    id: "n1",
    pathway_id: "w1",
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    raised_by_name: "Jordan Praticien",
    raised_at: "2030-01-10T09:00:00Z",
    note: "Souhaite ajouter des séances de yoga.",
    resolved_at: null,
  },
];

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NeedsPage />
    </QueryClientProvider>,
  );
}

describe("NeedsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows who flagged what for which patient, and marks it handled", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        (input as Request).method === "POST"
          ? Response.json({ ...NEEDS[0], resolved_at: "2030-01-11T09:00:00Z" })
          : Response.json(NEEDS),
      );
    renderPage();

    expect(await screen.findByRole("link", { name: "Alex Synthetic" })).toHaveAttribute("href", "/pro/patients/p1");
    expect(screen.getByText("Souhaite ajouter des séances de yoga.")).toBeInTheDocument();
    expect(screen.getByText(/Signalé par Jordan Praticien/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Marquer comme traité pour Alex Synthetic" }));

    const post = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST");
    expect(post?.url).toMatch(/\/needs\/n1/);
  });

  it("says so when nothing is waiting", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([]));
    renderPage();

    expect(await screen.findByText("Aucun besoin en attente.")).toBeInTheDocument();
  });
});
