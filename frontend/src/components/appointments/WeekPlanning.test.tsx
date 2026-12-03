import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { addDays, instituteToday, mondayOf } from "../../lib/time";
import { WeekPlanning } from "./WeekPlanning";

const STAFF = [
  { id: "u1", email: "a@example.com", full_name: "Jordan Coach", role: "professional", discipline: "APA" },
  { id: "u2", email: "b@example.com", full_name: "Sam Sophro", role: "professional", discipline: "Sophrologie" },
];
const MONDAY = mondayOf(instituteToday());

const SLOTS = [
  {
    id: "a1",
    professional_id: "u1",
    professional_name: "Jordan Coach",
    starts_at: `${MONDAY}T08:00:00Z`,
    ends_at: `${MONDAY}T08:45:00Z`,
    status: "scheduled",
    patient_id: "p1",
    patient_name: "Alex Synthetic",
  },
  {
    id: "a2",
    professional_id: "u1",
    professional_name: "Jordan Coach",
    starts_at: `${addDays(MONDAY, 2)}T10:00:00Z`,
    ends_at: `${addDays(MONDAY, 2)}T10:45:00Z`,
    status: "scheduled",
    patient_id: null,
    patient_name: null,
  },
];

function mockApi() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request;
    return Response.json(request.url.includes("/care-staff") ? STAFF : SLOTS);
  });
}

function renderPlanning() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <WeekPlanning />
    </QueryClientProvider>,
  );
}

describe("WeekPlanning", () => {
  afterEach(() => vi.restoreAllMocks());

  it("asks who to show before loading anything", async () => {
    const fetch = mockApi();
    renderPlanning();

    expect(await screen.findByLabelText(/Jordan Coach/)).toBeInTheDocument();
    expect(
      screen.getByText("Cochez une ou plusieurs personnes dans la liste pour voir leur semaine."),
    ).toBeInTheDocument();
    expect(fetch.mock.calls.some(([input]) => (input as Request).url.includes("/planning"))).toBe(false);
  });

  it("shows the chosen person's week as a calendar, hiding patients outside one's teams", async () => {
    const fetch = mockApi();
    renderPlanning();

    await userEvent.click(await screen.findByLabelText(/Jordan Coach/));

    const calendar = await screen.findByRole("region", { name: "Rendez-vous de la semaine, un praticien par ligne" });
    expect(await within(calendar).findByLabelText(/Alex Synthetic/)).toBeInTheDocument();
    expect(within(calendar).getByLabelText(/Occupé/)).toBeInTheDocument();
    const request = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.url.includes("/planning"));
    expect(request?.url).toContain(`monday=${MONDAY}`);
    expect(request?.url).toContain("days=7");
    expect(request?.url).toContain("professional_ids=u1");
  });

  it("moves one period at a time", async () => {
    const fetch = mockApi();
    renderPlanning();
    await userEvent.click(await screen.findByLabelText(/Jordan Coach/));

    await userEvent.click(screen.getByRole("button", { name: "Période suivante" }));

    await vi.waitFor(() => {
      const last = fetch.mock.calls.at(-1)?.[0] as Request;
      expect(last.url).toContain(`monday=${addDays(MONDAY, 7)}`);
    });
  });

  it("switches to the month, the year and a list", async () => {
    const fetch = mockApi();
    renderPlanning();
    await userEvent.click(await screen.findByLabelText(/Jordan Coach/));
    const lastUrl = () => (fetch.mock.calls.at(-1)?.[0] as Request).url;

    await userEvent.click(screen.getByRole("radio", { name: "Mois" }));
    await vi.waitFor(() => expect(lastUrl()).toMatch(/days=(35|42)/));

    await userEvent.click(screen.getByRole("radio", { name: "Année" }));
    await vi.waitFor(() => expect(lastUrl()).toMatch(/days=36[56]/));

    await userEvent.click(screen.getByRole("radio", { name: "Semaine" }));
    await userEvent.click(screen.getByRole("radio", { name: "Liste" }));
    expect(await screen.findByText("Alex Synthetic")).toBeInTheDocument();
    expect(screen.getAllByText("Jordan Coach").length).toBeGreaterThan(0);
  });

  it("shows a whole discipline in one tap from the empty state", async () => {
    const fetch = mockApi();
    renderPlanning();

    await userEvent.click(await screen.findByRole("button", { name: /^APA/ }));

    expect(await screen.findByRole("checkbox", { name: /Jordan Coach/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Sam Sophro/ })).not.toBeChecked();
    const request = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.url.includes("/planning"));
    expect(request?.url).toContain("professional_ids=u1");
  });
});
