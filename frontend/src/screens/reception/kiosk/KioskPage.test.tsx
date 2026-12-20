import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { KioskPage } from "./KioskPage";

function renderKiosk() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <KioskPage />
    </QueryClientProvider>,
  );
}

describe("KioskPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows today's code as a QR code, and a way back to the board for reception", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      Response.json({ day: "2030-01-10", code: "Ab3-x9Yz" }),
    );
    renderKiosk();

    const qr = await screen.findByRole("img", { name: "Code QR pour signaler votre arrivée" });
    expect(qr.querySelector("path")?.getAttribute("d")).toMatch(/^M\d/);
    expect(screen.getByRole("heading", { name: "Bienvenue" })).toBeInTheDocument();
    expect(screen.getByText("Pas de téléphone ? Présentez-vous à l’accueil.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quitter la borne" })).toHaveAttribute("href", "/accueil");
  });
});
