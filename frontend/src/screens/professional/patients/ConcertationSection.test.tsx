import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ConcertationSection } from "./ConcertationSection";

const HELD_ITEM = {
  id: "i0",
  meeting_id: "m0",
  meeting_kind: "coordination",
  meeting_on: "2030-01-08",
  meeting_status: "held",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  reason: "Sommeil dégradé.",
  proposed_by_name: "Jordan Praticien",
  proposed_at: "2030-01-02T09:00:00Z",
  outcome: "Orienter vers la sophrologie.",
  outcome_by_name: "Claire Coordination",
  outcome_at: "2030-01-08T11:00:00Z",
  task_id: null,
  can_withdraw: false,
  can_record_outcome: false,
};

const UPCOMING = [
  { id: "m1", kind: "rct", meeting_on: "2030-01-17" },
  { id: "m2", kind: "coordination", meeting_on: "2030-01-22" },
];

function renderSection() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ConcertationSection patientId="p1" />
    </QueryClientProvider>,
  );
}

describe("ConcertationSection", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists past discussions with their decision", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({ items: [HELD_ITEM], upcoming: UPCOMING }),
    );
    renderSection();

    expect(await screen.findByText("Sommeil dégradé.")).toBeInTheDocument();
    expect(screen.getByText("Orienter vers la sophrologie.")).toBeInTheDocument();
    expect(screen.getByText("Tenue")).toBeInTheDocument();
  });

  it("proposes the file for the next meeting with a reason", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        (input as Request).method === "POST"
          ? Response.json({ ...HELD_ITEM, id: "i1", meeting_id: "m1" }, { status: 201 })
          : Response.json({ items: [], upcoming: UPCOMING }),
      );
    renderSection();

    await userEvent.click(await screen.findByRole("button", { name: "Proposer pour la prochaine réunion" }));
    await userEvent.type(screen.getByLabelText("Pourquoi en discuter ?"), "Revoir le plan de soins");
    await userEvent.click(screen.getByRole("button", { name: "Proposer" }));

    const post = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST");
    expect(post?.url).toMatch(/\/concertations\/m1\/items$/);
    expect(await post?.json()).toEqual({ patient_id: "p1", reason: "Revoir le plan de soins" });
    expect(await screen.findByRole("status")).toHaveTextContent("Dossier ajouté à l’ordre du jour");
  });

  it("only offers meetings the file isn't already on", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({
        items: [{ ...HELD_ITEM, meeting_id: "m1", meeting_status: "planned", outcome: null, can_withdraw: true }],
        upcoming: UPCOMING,
      }),
    );
    renderSection();

    await userEvent.click(await screen.findByRole("button", { name: "Proposer pour la prochaine réunion" }));

    expect(screen.getAllByRole("option").map((o) => o.getAttribute("value"))).toEqual(["m2"]);
    expect(screen.getByRole("button", { name: "Retirer" })).toBeInTheDocument();
  });

  it("says when no meeting is planned", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ items: [], upcoming: [] }));
    renderSection();

    expect(await screen.findByText("Ce dossier n’a pas encore été proposé en réunion.")).toBeInTheDocument();
    expect(screen.getByText("Aucune réunion à venir n’est planifiée pour l’instant.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Proposer pour la prochaine réunion" })).not.toBeInTheDocument();
  });
});
