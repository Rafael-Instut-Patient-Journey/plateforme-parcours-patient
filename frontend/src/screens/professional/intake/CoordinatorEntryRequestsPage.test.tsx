import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CoordinatorEntryRequestsPage } from "./CoordinatorEntryRequestsPage";

const BASE = { referring_doctor: null, note: null, updated_at: "2030-01-08T09:00:00Z" };

const REQUESTS = [
  {
    ...BASE,
    id: "r1",
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    route: "partner_institute",
    received_on: "2030-01-02",
    status: "hdj_planned",
    hdj_date: "2030-01-20",
    next_statuses: ["hdj_planned", "pathway_started", "declined", "withdrawn"],
  },
  {
    ...BASE,
    id: "r2",
    patient_id: "p2",
    patient_name: "Sam Exemple",
    route: "partner_physician",
    received_on: "2030-01-03",
    status: "hdj_planned",
    hdj_date: "2030-01-13",
    next_statuses: ["hdj_planned", "pathway_started", "declined", "withdrawn"],
  },
  {
    ...BASE,
    id: "r3",
    patient_id: "p3",
    patient_name: "Noa Fictif",
    route: "website",
    received_on: "2030-01-01",
    status: "pathway_started",
    hdj_date: "2030-01-06",
    next_statuses: [],
  },
];

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <CoordinatorEntryRequestsPage />
    </QueryClientProvider>,
  );
}

describe("CoordinatorEntryRequestsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("groups requests by where they stand, the next HDJ first", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(REQUESTS));
    renderPage();

    // Each state has one label, the same as its badge, and its count sits only in the heading.
    const planned = await screen.findByRole("region", { name: /^HDJ planifiée/ });
    const names = within(planned)
      .getAllByRole("listitem")
      .map((li) => li.textContent);
    expect(names[0]).toContain("Sam Exemple");
    expect(names[1]).toContain("Alex Synthetic");
    const closed = screen.getByRole("region", { name: /Clôturées/ });
    expect(within(closed).getByText("Parcours démarré")).toBeInTheDocument();
    expect(within(closed).queryByRole("button")).not.toBeInTheDocument();
  });

  it("starts the pathway status and points to the patient's file to open the pathway itself", async () => {
    const bodies: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const request = input as Request;
      if (request.method === "POST") {
        bodies.push(await request.json());
        return Response.json({ ...REQUESTS[0], status: "pathway_started", next_statuses: [] });
      }
      return Response.json(REQUESTS);
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Faire avancer la demande de Alex Synthetic" }));
    // After a planned HDJ, starting the pathway is the step already chosen.
    expect(screen.getByRole("radio", { name: "Démarrer le parcours" })).toHaveAttribute("aria-checked", "true");

    expect(screen.getByRole("link", { name: "Ouvrir la fiche de Alex Synthetic" })).toHaveAttribute(
      "href",
      "/pro/patients/p1",
    );
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));
    expect(bodies).toEqual([{ status: "pathway_started", hdj_date: null }]);
  });

  it("says when a step was refused by the API", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      (input as Request).method === "POST" ? Response.json({ detail: "no" }, { status: 409 }) : Response.json(REQUESTS),
    );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Faire avancer la demande de Sam Exemple" }));
    await userEvent.click(screen.getByRole("radio", { name: "Classer sans suite" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmer" }));

    expect(await screen.findByText(/la demande a peut-être déjà avancé/)).toBeInTheDocument();
  });
});
