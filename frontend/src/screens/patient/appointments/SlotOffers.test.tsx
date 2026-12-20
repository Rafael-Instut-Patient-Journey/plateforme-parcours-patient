import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { SlotOffer } from "../../../api/scheduling";
import { SlotOffers } from "./SlotOffers";

const OFFER: SlotOffer = {
  id: "o1",
  starts_at: "2030-01-10T09:00:00Z",
  ends_at: "2030-01-10T09:45:00Z",
  professional_name: "Jordan Praticien",
  professional_discipline: "Sophrologie",
  status: "open",
};

/** The offers query answers `offers` until a POST; the POST answers `status`. */
function replies(offers: SlotOffer[], status = 200) {
  let answered = false;
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request;
    if (request.method === "POST") {
      answered = true;
      return status === 200 ? Response.json({}) : Response.json({ detail: "taken" }, { status });
    }
    return Response.json(answered ? [] : offers);
  });
}

function renderOffers() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SlotOffers />
    </QueryClientProvider>,
  );
}

describe("SlotOffers", () => {
  afterEach(() => vi.restoreAllMocks());

  it("offers the freed time and books it when the patient takes it", async () => {
    const fetch = replies([OFFER]);
    renderOffers();

    await userEvent.click(await screen.findByRole("button", { name: /^Prendre ce créneau\s*le 10 janvier/ }));

    const post = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST");
    expect(post?.url).toMatch(/\/slot-offers\/o1\/accept$/);
    expect(await screen.findByText("C’est noté : le rendez-vous est dans votre liste.")).toBeInTheDocument();
  });

  it("says plainly when another patient was faster", async () => {
    replies([OFFER], 409);
    renderOffers();

    await userEvent.click(await screen.findByRole("button", { name: /^Prendre ce créneau/ }));

    expect(await screen.findByText(/vient d’être pris par un autre patient/)).toBeInTheDocument();
  });

  it("declines without booking", async () => {
    const fetch = replies([OFFER]);
    renderOffers();

    await userEvent.click(await screen.findByRole("button", { name: /^Non merci/ }));

    const post = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST");
    expect(post?.url).toMatch(/\/slot-offers\/o1\/decline$/);
  });

  it("shows nothing when no time is offered", async () => {
    const fetch = replies([]);
    renderOffers();

    await vi.waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.queryByRole("region")).toBeNull();
  });
});
