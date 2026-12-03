import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CallsSection } from "./CallsSection";

const ATTEMPTS = [
  {
    id: "a2",
    patient_id: "p1",
    called_at: "2030-01-10T10:00:00Z",
    called_by_name: "Marie Accueil",
    outcome: "rebooked",
    note: null,
  },
  {
    id: "a1",
    patient_id: "p1",
    called_at: "2030-01-09T10:00:00Z",
    called_by_name: "Marie Accueil",
    outcome: "wrong_number",
    note: "Nouveau numéro demandé par courrier",
  },
];

function renderSection() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CallsSection patientId="p1" patientName="Alex Synthetic" />
    </QueryClientProvider>,
  );
}

describe("CallsSection", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists the patient's calls, newest first, and opens the call form", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(ATTEMPTS));
    renderSection();

    const items = await screen.findAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Joint · rendez-vous repris");
    expect(items[1]).toHaveTextContent("Numéro erroné");
    expect(screen.getByText("Nouveau numéro demandé par courrier")).toBeInTheDocument();
    expect((fetch.mock.calls[0][0] as Request).url).toMatch(/\/reception\/patients\/p1\/call-attempts$/);

    await userEvent.click(screen.getByRole("button", { name: "Noter un appel" }));

    expect(screen.getByRole("radio", { name: "Message laissé" })).toBeInTheDocument();
  });

  it("says so when nobody has called yet", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([]));
    renderSection();

    expect(await screen.findByText("Aucun appel noté.")).toBeInTheDocument();
  });
});
