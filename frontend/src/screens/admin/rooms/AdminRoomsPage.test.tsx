import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminRoomsPage } from "./AdminRoomsPage";

const ROOMS = [
  { id: "r1", name: "Cabinet 1", kind: "consultation", capacity: 1, equipment: null, active: true },
  { id: "r2", name: "Salle de mouvement", kind: "movement", capacity: 8, equipment: "Tapis", active: true },
] as const;

function replies() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request;
    if (request.url.includes("/care-staff")) return Response.json([]);
    if (request.url.includes("/discipline-needs")) return Response.json([]);
    return Response.json(ROOMS);
  });
}

function posted(fetch: ReturnType<typeof replies>, ending: string): Request | undefined {
  return fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST" && r.url.endsWith(ending));
}

describe("AdminRoomsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists the rooms and adds one", async () => {
    const fetch = replies();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AdminRoomsPage />
      </QueryClientProvider>,
    );

    const list = await screen.findByRole("region", { name: "Salles de l’Institut" });
    expect(await within(list).findByText("Salle de mouvement")).toBeInTheDocument();
    await userEvent.type(within(list).getByRole("textbox", { name: /Nom/ }), "Cabinet 3");
    await userEvent.click(within(list).getByRole("button", { name: "Ajouter la salle" }));

    expect(await posted(fetch, "/api/v1/rooms")?.json()).toEqual({
      name: "Cabinet 3",
      kind: "consultation",
      capacity: 1,
      equipment: "",
    });
  });

  it("asks before making a room unavailable, then stops its bookings", async () => {
    const fetch = replies();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AdminRoomsPage />
      </QueryClientProvider>,
    );

    await userEvent.click(await screen.findByRole("button", { name: /Rendre indisponible\s*· Cabinet 1/ }));
    await userEvent.click(screen.getByRole("button", { name: "Oui, la rendre indisponible" }));

    const patch = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "PATCH");
    expect(patch?.url).toContain("/api/v1/rooms/r1");
    expect(await patch?.json()).toEqual({ active: false });
  });
});
