import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FaqPage } from "./FaqPage";

function renderFaq(reply: () => Response) {
  vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.resolve(reply()));
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FaqPage />
    </QueryClientProvider>,
  );
}

describe("FaqPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("says no question is published yet, and leaves out the click hint", async () => {
    renderFaq(() => Response.json([]));

    expect(await screen.findByRole("heading", { name: "Aucune question publiée pour le moment." })).toBeInTheDocument();
    expect(screen.getByText(/apparaîtront sur cette page/)).toBeInTheDocument();
    expect(screen.queryByText(/Cliquez sur une question/)).not.toBeInTheDocument();
  });

  it("lists the published questions by category and opens an answer", async () => {
    renderFaq(() =>
      Response.json([
        {
          id: "cat-1",
          name: "Rendez-vous",
          entries: [{ id: "e-1", question: "Comment annuler un rendez-vous ?", answer: "Prévenez l’accueil." }],
        },
      ]),
    );

    expect(await screen.findByRole("heading", { name: "Rendez-vous" })).toBeInTheDocument();
    expect(screen.getByText(/Cliquez sur une question/)).toBeInTheDocument();
    await userEvent.click(screen.getByText("Comment annuler un rendez-vous ?"));
    expect(screen.getByText("Prévenez l’accueil.")).toBeVisible();
  });

  it("offers to try again when the questions cannot load", async () => {
    renderFaq(() => Response.json({ detail: "down" }, { status: 500 }));

    expect(await screen.findByRole("alert")).toBeInTheDocument();
  });
});
