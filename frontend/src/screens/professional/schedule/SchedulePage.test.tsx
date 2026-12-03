import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { session } from "../../../api/core/session";
import { SchedulePage } from "./SchedulePage";

const NOW = new Date("2030-01-10T08:00:00Z");
const APPOINTMENT = {
  id: "a1",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  professional_id: "u1",
  professional_name: "Sacha Praticien",
  starts_at: "2030-01-10T09:30:00Z",
  ends_at: "2030-01-10T10:15:00Z",
  status: "scheduled",
};
const GROUP = {
  id: "g1",
  professional_id: "u1",
  professional_name: "Sacha Praticien",
  title: "Atelier collectif",
  starts_at: "2030-01-11T13:00:00Z",
  ends_at: "2030-01-11T14:00:00Z",
  capacity: 10,
  enrolled: 6,
  status: "scheduled",
};

function mockApi() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = new URL((input as Request).url);
    if (url.pathname.endsWith("/appointments/mine")) {
      const start = url.searchParams.get("start") ?? "";
      return Response.json(start < APPOINTMENT.starts_at && start > "2030-01-06" ? [APPOINTMENT] : []);
    }
    if (url.pathname.endsWith("/group-sessions")) return Response.json([GROUP]);
    return Response.json([]);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SchedulePage />
    </QueryClientProvider>,
  );
}

describe("SchedulePage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    session.start("test-token");
  });
  afterEach(() => {
    session.end();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("lays the week out as a calendar with consultations and group sessions", async () => {
    mockApi();
    renderPage();

    const calendar = await screen.findByRole("region", { name: /^Semaine du/ });
    expect(
      await within(calendar).findByRole("link", { name: "10 h 30 – 11 h 15, Alex Synthetic, Prévu" }),
    ).toHaveAttribute("href", "/pro/patients/p1");
    expect(within(calendar).getByRole("link", { name: "14 h 00 – 15 h 00, Atelier collectif, Séance de groupe" }));
    expect(screen.getByText("1 consultation · 1 séance collective")).toBeInTheDocument();
  });

  it("shows the chosen day as a list on a phone", async () => {
    mockApi();
    renderPage();

    const week = await screen.findByRole("group", { name: "Jours de la semaine" });
    await userEvent.click(within(week).getByRole("button", { name: /vendredi 11 janvier/ }));

    expect(within(week).getByRole("button", { name: /vendredi 11 janvier/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("link", { name: "Atelier collectif" })).toHaveLength(1);
  });

  it("moves to the next week and says when it is empty", async () => {
    mockApi();
    renderPage();

    await screen.findByText("1 consultation · 1 séance collective");
    await userEvent.click(screen.getByRole("button", { name: "Semaine suivante" }));

    expect(await screen.findByText("Aucun rendez-vous cette semaine.")).toBeInTheDocument();
  });
});
