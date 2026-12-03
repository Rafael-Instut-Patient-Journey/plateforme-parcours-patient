import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ConcertationPage } from "./ConcertationPage";

const ITEM = {
  id: "i1",
  meeting_id: "m1",
  meeting_kind: "rct",
  meeting_on: "2030-01-17",
  meeting_status: "planned",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  reason: "Fatigue persistante, revoir le plan.",
  proposed_by_name: "Jordan Praticien",
  proposed_at: "2030-01-10T09:00:00Z",
  outcome: null,
  outcome_by_name: null,
  outcome_at: null,
  task_id: null,
  can_withdraw: false,
  can_record_outcome: true,
};

const UPCOMING = {
  id: "m1",
  kind: "rct",
  meeting_on: "2030-01-17",
  status: "planned",
  held_at: null,
  items: [ITEM],
  other_items: 2,
  can_hold: true,
};

const PAST = {
  id: "m0",
  kind: "coordination",
  meeting_on: "2030-01-08",
  status: "held",
  held_at: "2030-01-08T12:00:00Z",
  items: [
    {
      ...ITEM,
      id: "i0",
      meeting_id: "m0",
      meeting_kind: "coordination",
      meeting_status: "held",
      outcome: "Ajouter un suivi diététique.",
      outcome_by_name: "Claire Coordination",
      can_record_outcome: false,
    },
  ],
  other_items: 0,
  can_hold: false,
};

const BOARD = {
  upcoming: [UPCOMING],
  past: [PAST],
  suggestions: [{ kind: "coordination", meeting_on: "2030-01-15" }],
  can_plan: true,
};

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ConcertationPage />
    </QueryClientProvider>,
  );
}

function requests(fetch: { mock: { calls: unknown[][] } }): Request[] {
  return fetch.mock.calls.map(([input]) => input as Request);
}

describe("ConcertationPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the upcoming agenda, the files the reader can't see as a count, and past meetings folded", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(BOARD));
    renderPage();

    const meeting = await screen.findByRole("article", { name: "Réunion de concertation transdisciplinaire (RCT)" });
    expect(within(meeting).getByRole("link", { name: "Alex Synthetic" })).toHaveAttribute("href", "/pro/patients/p1");
    expect(within(meeting).getByText("Fatigue persistante, revoir le plan.")).toBeInTheDocument();
    expect(within(meeting).getByText("3 dossiers")).toBeInTheDocument();
    expect(within(meeting).getByText("Et 2 dossiers de patients hors de vos équipes de soins.")).toBeInTheDocument();
    expect(screen.getByText("Réunion de coordination")).toBeInTheDocument();
    expect(screen.getByText("Ajouter un suivi diététique.")).not.toBeVisible();
  });

  it("lets a coordinator record a decision with a follow-up task", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const request = input as Request;
      if (request.url.includes("/care-team/")) {
        return Response.json([
          {
            assignment_id: "a1",
            user_id: "u2",
            full_name: "Nadia Diététique",
            role: "professional",
            discipline: null,
            reason: "care_team",
            note: null,
            added_by_name: null,
            added_at: null,
          },
        ]);
      }
      if (request.method === "POST") return Response.json({ ...ITEM, outcome: "Suivi diététique" });
      return Response.json(BOARD);
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Noter la décision pour Alex Synthetic" }));
    await userEvent.type(screen.getByLabelText("Décision pour Alex Synthetic"), "Suivi diététique");
    await userEvent.click(screen.getByRole("checkbox", { name: "Créer une tâche de suivi" }));
    await userEvent.type(screen.getByLabelText("Tâche"), "Proposer un créneau");
    await userEvent.selectOptions(
      await screen.findByLabelText("Confiée à"),
      await screen.findByRole("option", { name: "Nadia Diététique" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la décision" }));

    const post = requests(fetch).find((r) => r.method === "POST");
    expect(post?.url).toMatch(/\/concertations\/items\/i1\/outcome$/);
    expect(await post?.json()).toEqual({
      decision: "Suivi diététique",
      task: { title: "Proposer un créneau", assigned_to: "u2", due_on: null },
    });
  });

  it("plans a meeting with the suggested day pre-filled", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        (input as Request).method === "POST" ? Response.json(UPCOMING, { status: 201 }) : Response.json(BOARD),
      );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Planifier une réunion" }));
    expect(screen.getByLabelText("Date")).toHaveValue("2030-01-15");
    await userEvent.click(screen.getByRole("button", { name: "Planifier" }));

    const post = requests(fetch).find((r) => r.method === "POST");
    expect(await post?.json()).toEqual({ kind: "coordination", meeting_on: "2030-01-15" });
  });

  it("offers no coordinator actions to a practitioner", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({
        ...BOARD,
        can_plan: false,
        suggestions: [],
        upcoming: [{ ...UPCOMING, can_hold: false, items: [{ ...ITEM, can_record_outcome: false }] }],
      }),
    );
    renderPage();

    await screen.findByRole("article", { name: "Réunion de concertation transdisciplinaire (RCT)" });
    expect(screen.queryByRole("button", { name: "Planifier une réunion" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Noter la décision/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Marquer comme tenue" })).not.toBeInTheDocument();
  });

  it("says when no meeting is planned", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({ upcoming: [], past: [], suggestions: [], can_plan: false }),
    );
    renderPage();

    expect(await screen.findByText("Aucune réunion planifiée.")).toBeInTheDocument();
    expect(screen.getByText("Aucune réunion tenue pour l’instant.")).toBeInTheDocument();
  });

  it("shows the not-allowed state when the API refuses", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({ detail: "Forbidden" }, { status: 403 }),
    );
    renderPage();

    expect(await screen.findByText("Vous n’avez pas accès à cette page.")).toBeInTheDocument();
  });
});
