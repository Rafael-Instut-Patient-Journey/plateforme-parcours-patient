import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { setTestUrl } from "../../../test/router";
import { ReceptionPatientsPage } from "./ReceptionPatientsPage";

const PATIENTS = [
  { id: "p1", first_name: "Alex", last_name: "Synthetic", birth_date: "1975-05-05", email: null, phone: "0612345678" },
];

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ReceptionPatientsPage />
    </QueryClientProvider>,
  );
}

describe("ReceptionPatientsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("starts from the search handed over by the day board", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(PATIENTS));
    setTestUrl("/accueil/patients?q=Synth");
    renderPage();

    expect(screen.getByRole("searchbox", { name: "Rechercher par nom ou téléphone" })).toHaveValue("Synth");
    const row = await screen.findByRole("link", { name: /Alex Synthetic/ });
    expect(row).toHaveAttribute("href", "/accueil/patients/p1");
    expect(row).not.toHaveTextContent("06 12 34 56 78");
    await vi.waitFor(() =>
      expect(fetch.mock.calls.some(([input]) => (input as Request).url.includes("search=Synth"))).toBe(true),
    );
  });
});
