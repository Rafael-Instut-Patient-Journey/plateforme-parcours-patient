import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LostPage } from "./LostPage";

const LOST = [
  {
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    phone: "0612345678",
    follow_up: {
      status: "possibly_lost",
      reasons: ["missed_in_a_row", "unanswered_calls"],
      decided_at: null,
      decided_by_name: null,
    },
    last_appointment_at: "2030-01-08T09:00:00Z",
    next_appointment_at: null,
    attempts: [
      {
        id: "a1",
        patient_id: "p1",
        called_at: "2030-01-09T10:00:00Z",
        called_by_name: "Marie Accueil",
        outcome: "no_answer",
        note: null,
      },
    ],
  },
  {
    patient_id: "p2",
    patient_name: "Sam Exemple",
    phone: null,
    follow_up: {
      status: "confirmed_lost",
      reasons: [],
      decided_at: "2030-01-10T09:00:00Z",
      decided_by_name: "Claire Coordination",
    },
    last_appointment_at: null,
    next_appointment_at: null,
    attempts: [],
  },
];

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <LostPage />
    </QueryClientProvider>,
  );
}

function posts(fetch: { mock: { calls: unknown[][] } }) {
  return fetch.mock.calls.map(([input]) => input as Request).filter((r) => r.method === "POST");
}

describe("LostPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("separates patients to review from those confirmed, with the reasons", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(LOST));
    renderPage();

    const toReview = await screen.findByRole("region", { name: /À examiner/ });
    expect(within(toReview).getByRole("link", { name: "Alex Synthetic" })).toHaveAttribute("href", "/pro/patients/p1");
    expect(within(toReview).getByText("Perdu de vue ?")).toBeInTheDocument();
    expect(
      within(toReview).getByText("Absences consécutives, rien de prévu · Appels restés sans réponse"),
    ).toBeInTheDocument();
    const confirmed = screen.getByRole("region", { name: /Confirmés perdus de vue/ });
    expect(within(confirmed).getByText(/Confirmé le .* par Claire Coordination/)).toBeInTheDocument();
    // A confirmed patient can only be marked as back.
    expect(within(confirmed).queryByRole("button", { name: /Confirmer perdu de vue/ })).not.toBeInTheDocument();
  });

  it("asks before confirming a patient as lost, then records the decision", async () => {
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
      (input as Request).method === "POST"
        ? Response.json({
            id: "r1",
            patient_id: "p1",
            decision: "confirmed_lost",
            decided_at: "2030-01-11T09:00:00Z",
          })
        : Response.json(LOST),
    );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Confirmer perdu de vue pour Alex Synthetic" }));
    expect(posts(fetch)).toHaveLength(0);
    await userEvent.click(
      within(screen.getByRole("group", { name: "Confirmer que Alex Synthetic est perdu de vue ?" })).getByRole(
        "button",
        {
          name: "Confirmer perdu de vue",
        },
      ),
    );

    const [post] = posts(fetch);
    expect(post.url).toMatch(/\/reception\/follow-up-reviews$/);
    expect(await post.json()).toEqual({ patient_id: "p1", decision: "confirmed_lost" });
  });

  it("marks a patient as back", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        (input as Request).method === "POST"
          ? Response.json({ id: "r1", patient_id: "p2", decision: "resumed", decided_at: "2030-01-11T09:00:00Z" })
          : Response.json(LOST),
      );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "A repris pour Sam Exemple" }));

    const [post] = posts(fetch);
    expect(await post.json()).toEqual({ patient_id: "p2", decision: "resumed" });
  });

  it("shows the call history and lets the coordinator log a call", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(LOST));
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Appels.*pour Alex Synthetic/ }));

    expect(screen.getByText(/par Marie Accueil/)).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Pas de réponse" })).toBeInTheDocument();
  });

  it("says so when nobody needs reviewing", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([]));
    renderPage();

    expect(await screen.findByText("Aucun patient à examiner.")).toBeInTheDocument();
  });

  it("shows a not-allowed state when the API refuses", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ detail: "no" }, { status: 403 }));
    renderPage();

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
