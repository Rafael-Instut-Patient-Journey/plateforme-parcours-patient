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
    if (url.pathname.endsWith("/auth/me"))
      return Response.json({
        id: "u1",
        email: "s@example.com",
        full_name: "Sacha Praticien",
        role: "professional",
        discipline: "Sophrologie",
      });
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
    vi.useRealTimers();
    session.end();
    vi.restoreAllMocks();
  });

  it("shows the week's consultations and the group sessions one leads in the calendar", async () => {
    mockApi();
    renderPage();

    const calendar = await screen.findByRole("region", { name: "Mon planning" });
    expect(await within(calendar).findByLabelText(/Alex Synthetic/)).toBeInTheDocument();
    expect(within(calendar).getByLabelText(/Atelier collectif/)).toBeInTheDocument();
  });

  it("asks the API for the period shown and moves one period at a time", async () => {
    const fetch = mockApi();
    renderPage();
    await screen.findByRole("region", { name: "Mon planning" });

    await userEvent.click(screen.getByRole("button", { name: "Période suivante" }));

    await vi.waitFor(() => {
      const urls = fetch.mock.calls
        .map(([input]) => (input as Request).url)
        .filter((u) => u.includes("/appointments/mine"));
      expect(urls.some((u) => u.includes("start=2030-01-13"))).toBe(true);
    });
  });

  it("switches to a list of the period", async () => {
    mockApi();
    renderPage();
    await screen.findByRole("region", { name: "Mon planning" });

    await userEvent.click(screen.getByRole("radio", { name: "Liste" }));

    expect(await screen.findByText("Alex Synthetic")).toBeInTheDocument();
  });
});
