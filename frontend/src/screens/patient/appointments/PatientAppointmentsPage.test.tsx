import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../../api/core/client";
import { PatientAppointmentsPage } from "./PatientAppointmentsPage";

const APPOINTMENT = {
  id: "a1",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  professional_id: "u2",
  professional_name: "Sam Exemple",
  starts_at: "2030-01-10T09:30:00Z",
  ends_at: "2030-01-10T10:15:00Z",
  kind: "on_site",
  status: "scheduled",
};
const SESSION = {
  id: "g1",
  professional_id: "u1",
  professional_name: "Jordan Coach",
  title: "Yoga",
  starts_at: "2030-01-10T17:00:00Z",
  ends_at: "2030-01-10T18:00:00Z",
  capacity: 12,
  enrolled: 5,
  status: "scheduled",
};

function mockApi(replies: { appointments?: object[]; groups?: object[]; rooms?: object[] }) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.includes("/rooms/appointments")) return Response.json(replies.rooms ?? []);
    if (url.includes("/appointments/mine")) return Response.json(replies.appointments ?? []);
    if (url.includes("/group-sessions/mine")) return Response.json(replies.groups ?? []);
    return Response.json([]);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <PatientAppointmentsPage />
    </QueryClientProvider>,
  );
}

describe("PatientAppointmentsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("says in which room an appointment takes place, once confirmed", async () => {
    mockApi({ appointments: [APPOINTMENT], rooms: [{ appointment_id: "a1", room_name: "Cabinet 1" }] });
    renderPage();

    expect(await screen.findByText("Salle : Cabinet 1")).toBeInTheDocument();
  });

  it("groups appointments and classes by day, each with the person to meet", async () => {
    mockApi({
      appointments: [APPOINTMENT, { ...APPOINTMENT, id: "a2", starts_at: "2030-01-12T09:30:00Z" }],
      groups: [SESSION],
    });
    renderPage();

    const agenda = await screen.findByRole("list", { name: "Vos rendez-vous à venir, jour par jour" });
    expect(await within(agenda).findByText("Yoga")).toBeInTheDocument();
    const days = within(agenda).getAllByRole("heading", { level: 2 });
    expect(days).toHaveLength(2);
    expect(days[0]).toHaveTextContent(/jeudi 10 janvier/i);
    const firstDay = days[0].closest("li") as HTMLElement;
    expect(within(firstDay).getByText("Sam Exemple")).toBeInTheDocument();
    expect(within(firstDay).getByText("Jordan Coach")).toBeInTheDocument();
  });

  it("marks group classes so they never read as one-to-one appointments", async () => {
    mockApi({ appointments: [APPOINTMENT], groups: [SESSION] });
    renderPage();

    const yoga = (await screen.findByText("Yoga")).closest("li") as HTMLElement;
    expect(yoga).toHaveAttribute("data-kind", "group");
    expect(within(yoga).getByText("Séance collective")).toBeInTheDocument();
    expect(within(yoga).getByText("Anime la séance")).toBeInTheDocument();
    const individual = screen.getByText("Sam Exemple").closest("li[data-kind]") as HTMLElement;
    expect(within(individual).getByText("Rendez-vous individuel")).toBeInTheDocument();
  });

  it("names an appointment after the practitioner's discipline and marks a phone session", async () => {
    mockApi({ appointments: [{ ...APPOINTMENT, professional_discipline: "Sophrologie", kind: "phone" }] });
    renderPage();

    const item = (await screen.findByText("Sophrologie")).closest("li[data-kind]") as HTMLElement;
    expect(within(item).queryByText("Rendez-vous individuel")).not.toBeInTheDocument();
    expect(within(item).getByText("Par téléphone")).toBeInTheDocument();
  });

  it("says nothing extra for an ordinary visit on site", async () => {
    mockApi({ appointments: [APPOINTMENT] });
    renderPage();

    await screen.findByText("Sam Exemple");
    expect(screen.queryByText("Par téléphone")).not.toBeInTheDocument();
  });

  it("keeps cancelled appointments and classes, quietly marked as cancelled", async () => {
    mockApi({
      appointments: [{ ...APPOINTMENT, status: "cancelled" }],
      groups: [{ ...SESSION, status: "cancelled" }],
    });
    renderPage();

    await screen.findByText("Yoga");
    expect(screen.getAllByText("Annulé")).toHaveLength(2);
  });

  it("gives each appointment the anchor the home page links to", async () => {
    mockApi({ appointments: [APPOINTMENT] });
    renderPage();

    const item = (await screen.findByText("Sam Exemple")).closest("li[data-kind]");
    expect(item).toHaveAttribute("id", "rdv-a1");
  });

  it("says so when nothing is planned", async () => {
    mockApi({});
    renderPage();

    expect(await screen.findByText("Aucun rendez-vous prévu.")).toBeInTheDocument();
  });

  it("shows the error state when the appointments can't load", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
      throw new ApiError(500, "down");
    });
    renderPage();

    expect(await screen.findByRole("button", { name: /Réessayer/ })).toBeInTheDocument();
  });

  it("writes the date of a day once in the list: the full words are there for screen readers", async () => {
    mockApi({ appointments: [APPOINTMENT] });
    renderPage();

    const day = (await screen.findAllByRole("heading", { level: 2 }))[0];
    expect(day.querySelectorAll(".md\\:sr-only")).toHaveLength(1);
    expect(day).toHaveTextContent(/jeudi 10 janvier/i);
  });

  it("shows the month with each day's sessions by name, and a chosen day's appointments under it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-01-08T08:00:00Z"));
    mockApi({ appointments: [{ ...APPOINTMENT, professional_discipline: "Sophrologie" }], groups: [SESSION] });
    renderPage();

    await userEvent.click(await screen.findByRole("radio", { name: "Mois" }));

    const grid = screen.getByRole("grid", { name: /janvier 2030/ });
    const tenth = within(grid).getByRole("button", { name: /jeudi 10 janvier · Sophrologie, 10 h 30 · Yoga, 18 h 00/ });
    expect(tenth).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("heading", { name: /jeudi 10 janvier/ })).toBeInTheDocument();
    expect(screen.getByText("Sam Exemple")).toBeInTheDocument();

    await userEvent.click(within(grid).getByRole("button", { name: /^vendredi 11 janvier/ }));
    expect(screen.getByText("Rien de prévu ce jour-là.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Aujourd’hui" })).toHaveAttribute("aria-current", "date");
    vi.useRealTimers();
  });
});
