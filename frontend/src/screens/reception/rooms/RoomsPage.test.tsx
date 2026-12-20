import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { RoomDay } from "../../../api/rooms";
import { RoomsPage } from "./RoomsPage";

const ROOMS = [
  { id: "r1", name: "Cabinet 1", kind: "consultation", capacity: 1, equipment: null, active: true },
  { id: "r2", name: "Salle de mouvement", kind: "movement", capacity: 8, equipment: "Tapis", active: true },
] as const;

const DAY: RoomDay = {
  day: "2030-01-15",
  rooms: [...ROOMS],
  placements: [
    {
      booking_id: "b1",
      appointment_id: "a1",
      group_session_id: null,
      title: "Alex Synthetic",
      professional_name: "Jordan Praticien",
      starts_at: "2030-01-15T08:00:00Z",
      ends_at: "2030-01-15T09:00:00Z",
      needs: "consultation",
      room_id: "r1",
      room_name: "Cabinet 1",
      status: "proposed",
    },
    {
      booking_id: null,
      appointment_id: null,
      group_session_id: "g1",
      title: "Atelier sommeil",
      professional_name: "Robin Kiné",
      starts_at: "2030-01-15T13:00:00Z",
      ends_at: "2030-01-15T14:00:00Z",
      needs: "group",
      room_id: null,
      room_name: null,
      status: null,
    },
  ],
};

function replies() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request;
    if (request.url.includes("/rooms/days/")) return Response.json(DAY);
    if (request.url.includes("/care-staff")) return Response.json([]);
    if (request.url.includes("/discipline-needs")) return Response.json([]);
    return Response.json(ROOMS);
  });
}

function posted(fetch: ReturnType<typeof replies>, ending: string): Request | undefined {
  return fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST" && r.url.endsWith(ending));
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RoomsPage />
    </QueryClientProvider>,
  );
}

describe("RoomsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the day's plan: what is placed, proposed, and still to place", async () => {
    replies();
    renderPage();

    expect(await screen.findByText("1 sur 2 placés · 1 à placer · 1 à confirmer")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Salle pour Alex Synthetic/ })).toHaveValue("r1");
    expect(screen.getByRole("combobox", { name: /Salle pour Atelier sommeil/ })).toHaveValue("");
    expect(screen.getByText("Proposée")).toBeInTheDocument();
    expect(screen.getByText("Séance collective")).toBeInTheDocument();
  });

  it("proposes rooms for what is left, and confirms the proposals", async () => {
    const fetch = replies();
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Proposer les salles" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirmer la proposition" }));

    expect(posted(fetch, "/propose")).toBeDefined();
    expect(posted(fetch, "/confirm")).toBeDefined();
  });

  it("puts a session in the room staff choose", async () => {
    const fetch = replies();
    renderPage();

    const select = await screen.findByRole("combobox", { name: /Salle pour Atelier sommeil/ });
    await userEvent.selectOptions(select, "r2");

    expect(await posted(fetch, "/rooms/bookings")?.json()).toEqual({
      appointment_id: null,
      group_session_id: "g1",
      room_id: "r2",
    });
  });

  it("shows a staff meeting in its room, without its subject, and leaves it out of the count", async () => {
    const meeting = {
      booking_id: "b9",
      appointment_id: null,
      group_session_id: null,
      meeting_id: "m1",
      title: "",
      professional_name: "Morgan Coordination",
      starts_at: "2030-01-15T10:00:00Z",
      ends_at: "2030-01-15T11:00:00Z",
      needs: "group" as const,
      room_id: "r2",
      room_name: "Salle de mouvement",
      status: "confirmed" as const,
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const request = input as Request;
      if (request.url.includes("/rooms/days/"))
        return Response.json({ ...DAY, placements: [...DAY.placements, meeting] });
      return Response.json(ROOMS);
    });
    renderPage();

    expect(await screen.findByText("Organisée par Morgan Coordination")).toBeInTheDocument();
    expect(screen.getByText("Réunion")).toBeInTheDocument();
    expect(screen.getByText("Réservée")).toBeInTheDocument();
    expect(screen.getByText("1 sur 2 placés · 1 à placer · 1 à confirmer")).toBeInTheDocument();
  });
});
