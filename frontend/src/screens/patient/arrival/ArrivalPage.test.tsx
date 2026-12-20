import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { setTestUrl, TestRoutes } from "../../../test/router";
import { ArrivalPage } from "./ArrivalPage";

const ARRIVAL = {
  starts_at: "2030-01-10T09:00:00Z",
  professional_name: "Jordan Praticien",
  professional_discipline: "Sophrologie",
  reported_at: "2030-01-10T08:52:00Z",
};

function renderAt(code: string) {
  setTestUrl(`/patient/arrivee/${code}`);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TestRoutes routes={{ "/patient/arrivee/:code": <ArrivalPage /> }} />
    </QueryClientProvider>,
  );
}

function replies(status = 200) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () =>
      status === 200 ? Response.json(ARRIVAL) : Response.json({ detail: "no" }, { status }),
    );
}

describe("ArrivalPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("sends nothing on opening, then the code from the QR code when the patient taps", async () => {
    const fetch = replies();
    renderAt("Ab3-x9Yz");

    expect(fetch).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Je suis arrivé" }));

    const request = fetch.mock.calls[0][0] as Request;
    expect(request.url).toMatch(/\/reception\/arrivals\/mine$/);
    expect(await request.json()).toEqual({ code: "Ab3-x9Yz" });
    expect(await screen.findByText("C’est noté, l’accueil est prévenu.")).toBeInTheDocument();
    expect(screen.getByText("Votre rendez-vous de 10 h 00 avec Jordan Praticien.")).toBeInTheDocument();
  });

  it("asks to scan again when the code is no longer today's", async () => {
    replies(409);
    renderAt("old");

    await userEvent.click(screen.getByRole("button", { name: "Je suis arrivé" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Scannez à nouveau le code");
  });

  it("sends the patient to the desk when there is nothing to check in today", async () => {
    replies(404);
    renderAt("Ab3-x9Yz");

    await userEvent.click(screen.getByRole("button", { name: "Je suis arrivé" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Adressez-vous à l’accueil");
  });
});
