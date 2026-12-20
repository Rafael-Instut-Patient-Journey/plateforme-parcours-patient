import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { session } from "../../../api/core/session";
import type { Meeting } from "../../../api/meetings";
import type { RoomSearch } from "../../../api/rooms";
import { MeetingsPage } from "./MeetingsPage";

const ME = { id: "me", email: "morgan@example.com", full_name: "Morgan Coordination", role: "coordinator" };
const STAFF = [
  { id: "u2", email: "sam@example.com", full_name: "Sam Praticien", role: "professional", discipline: "Sophrologie" },
];
const SMALL = { id: "r1", name: "Petite salle", kind: "group", capacity: 4, equipment: "Écran", active: true } as const;
const BIG = { id: "r2", name: "Grande salle", kind: "group", capacity: 20, equipment: null, active: true } as const;
const GYM = {
  id: "r3",
  name: "Salle de sport",
  kind: "movement",
  capacity: 12,
  equipment: null,
  active: true,
} as const;

const MEETING: Meeting = {
  id: "m1",
  title: "Point d’équipe",
  starts_at: "2030-01-15T13:00:00Z",
  ends_at: "2030-01-15T14:00:00Z",
  people: 3,
  organizer: { id: "me", full_name: "Morgan Coordination" },
  attendees: [{ id: "u2", full_name: "Sam Praticien" }],
  room_id: "r1",
  room_name: "Petite salle",
  teams_url: "https://teams.microsoft.com/l/meetup-join/synthetic",
  mine: true,
};

function replies({ meetings = [MEETING], search }: { meetings?: Meeting[]; search?: RoomSearch } = {}) {
  const found: RoomSearch = search ?? { fits: [SMALL, BIG], smaller: [], other_times: [] };
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request;
    const url = request.url;
    if (url.includes("/auth/me")) return Response.json(ME);
    if (url.includes("/care-staff")) return Response.json(STAFF);
    if (url.includes("/meetings/busy")) return Response.json([]);
    if (url.includes("/calendar"))
      return new Response("BEGIN:VCALENDAR\r\n", { headers: { "content-type": "text/calendar" } });
    if (url.includes("/rooms/available")) return Response.json(found);
    if (request.method === "POST") return Response.json({ ...MEETING, id: "m2" }, { status: 201 });
    return Response.json(meetings);
  });
}

function posted(fetch: ReturnType<typeof replies>): Request | undefined {
  return fetch.mock.calls
    .map(([input]) => input as Request)
    .find((r) => r.method === "POST" && r.url.endsWith("/api/v1/meetings"));
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MeetingsPage />
    </QueryClientProvider>,
  );
}

describe("MeetingsPage", () => {
  beforeEach(() => session.start("test-token"));
  afterEach(() => {
    vi.restoreAllMocks();
    session.end();
  });

  it("lists the meetings with Outlook, Teams and the organiser's actions", async () => {
    replies();
    renderPage();

    expect(await screen.findByText("Point d’équipe")).toBeInTheDocument();
    expect(screen.getByText(/Petite salle · 3 personnes/)).toBeInTheDocument();
    expect(screen.getByText(/Vous organisez · avec Sam Praticien/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Ajouter à Outlook/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Rejoindre sur Teams/ })).toHaveAttribute("href", MEETING.teams_url);
    expect(screen.getByRole("button", { name: /Modifier/ })).toBeInTheDocument();
  });

  it("books a meeting in the room it recommends", async () => {
    const fetch = replies({ meetings: [] });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Nouvelle réunion" }));
    await userEvent.type(screen.getByRole("textbox", { name: /Objet/ }), "Point d’équipe");
    await userEvent.click(await screen.findByRole("checkbox", { name: /Sam Praticien/ }));
    expect(await screen.findByRole("radio", { name: /Petite salle/ })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Réserver" }));

    const body = await posted(fetch)?.json();
    expect(body).toMatchObject({
      title: "Point d’équipe",
      people: 2,
      attendee_ids: ["u2"],
      room_id: "r1",
      teams_url: "",
    });
  });

  it("offers another time of the day when no room fits", async () => {
    replies({
      meetings: [],
      search: {
        fits: [],
        smaller: [],
        other_times: [{ starts_at: "2030-01-15T13:30:00Z", ends_at: "2030-01-15T14:30:00Z", room: GYM }],
      },
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Nouvelle réunion" }));

    expect(await screen.findByText("Aucune salle libre pour 1 personne à cette heure.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Sans salle/ })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "14 h 30 · Salle de sport" }));
    expect(screen.getByLabelText("Début")).toHaveValue("14:30");
  });

  it("hands Outlook the meeting's calendar file", async () => {
    const fetch = replies();
    const createObjectURL = vi.fn(() => "blob:meeting");
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Ajouter à Outlook/ }));

    const calendar = fetch.mock.calls.map(([input]) => (input as Request).url).find((u) => u.includes("/calendar"));
    expect(calendar).toContain("/api/v1/meetings/m1/calendar");
    expect(createObjectURL).toHaveBeenCalled();
  });
});
