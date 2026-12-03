import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CharterSection } from "./CharterSection";

const RECORD = {
  id: "c2",
  signed_on: "2026-01-06",
  consents_to_research: false,
  consents_to_report_sharing: true,
  consents_to_software: true,
  recorded_at: "2026-01-08T09:00:00Z",
  recorded_by: "u1",
  recorded_by_name: "Sam Accueil",
};
const EARLIER = {
  ...RECORD,
  id: "c1",
  signed_on: "2026-01-05",
  consents_to_research: true,
  recorded_at: "2026-01-06T09:00:00Z",
};

function renderSection() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CharterSection patientId="p1" />
    </QueryClientProvider>,
  );
}

describe("CharterSection", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the current consents in words and keeps earlier records", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({ current: RECORD, history: [RECORD, EARLIER] }),
    );
    renderSection();

    expect(await screen.findByText("Signée le 6 janvier 2026")).toBeInTheDocument();
    expect(screen.getByText("Refusé")).toBeInTheDocument();
    expect(screen.getAllByText("Accepté")).toHaveLength(2);
    expect(screen.getByText(/Enregistrée par Sam Accueil le 8 janvier 2026/)).toBeInTheDocument();
    expect(screen.getByText("Enregistrement précédent (1)")).toBeInTheDocument();
    expect(screen.getByText("Recherche : Oui · Comptes rendus : Oui · Logiciel : Oui")).toBeInTheDocument();
  });

  it("asks each consent before recording a new charter", async () => {
    const bodies: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const request = input as Request;
      if (request.method === "POST") {
        bodies.push(await request.json());
        return Response.json({ current: RECORD, history: [RECORD] }, { status: 201 });
      }
      return Response.json({ current: null, history: [] });
    });
    renderSection();

    await userEvent.click(await screen.findByRole("button", { name: "Enregistrer la charte signée" }));
    await userEvent.clear(screen.getByLabelText("Date de signature"));
    await userEvent.type(screen.getByLabelText("Date de signature"), "2026-01-06");
    const [research, sharing, software] = screen.getAllByRole("radiogroup");
    await userEvent.click(research.querySelector('[value="no"]')!);
    await userEvent.click(sharing.querySelector('[value="yes"]')!);
    // Saving waits for the third answer, and says so.
    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Enregistrer" })).toHaveAccessibleDescription(
      "Répondez aux trois consentements.",
    );
    expect(bodies).toEqual([]);

    await userEvent.click(software.querySelector('[value="yes"]')!);
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer" }));

    expect(bodies).toEqual([
      {
        signed_on: "2026-01-06",
        consents_to_research: false,
        consents_to_report_sharing: true,
        consents_to_software: true,
      },
    ]);
    expect(await screen.findByText("Signée le 6 janvier 2026")).toBeInTheDocument();
  });
});
