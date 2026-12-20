import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Encounter } from "../encounters/encounters";
import { ChangeMyAppointment } from "./ChangeMyAppointment";

const ENCOUNTER: Encounter = {
  id: "ap1",
  kind: "individual",
  title: "Sophrologie",
  mode: "on_site",
  professionalId: "u1",
  professionalName: "Jordan Praticien",
  startsAt: "2030-01-10T09:00:00Z",
  endsAt: "2030-01-10T09:45:00Z",
  status: "scheduled",
  patientCanChange: true,
};

const FREE = {
  day: "2030-01-10",
  minutes: 45,
  busy: [],
  free: [
    { starts_at: "2030-01-10T13:00:00Z", ends_at: "2030-01-10T13:45:00Z" },
    { starts_at: "2030-01-10T14:00:00Z", ends_at: "2030-01-10T14:45:00Z" },
  ],
};

function renderChange(encounter: Encounter = ENCOUNTER) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ChangeMyAppointment encounter={encounter} />
    </QueryClientProvider>,
  );
}

/** Answer the free-slot query, and echo anything posted. */
function apiReplies() {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    return url.includes("/free-slots") ? Response.json(FREE) : Response.json({});
  });
}

function posted(fetch: ReturnType<typeof apiReplies>, ending: string): Request | undefined {
  return fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST" && r.url.endsWith(ending));
}

describe("ChangeMyAppointment", () => {
  afterEach(() => vi.restoreAllMocks());

  it("moves the appointment to a free time the patient picks", async () => {
    const fetch = apiReplies();
    renderChange();

    await userEvent.click(screen.getByRole("button", { name: /^Déplacer/ }));
    await userEvent.click(await screen.findByRole("radio", { name: "15 h 00" }));
    await userEvent.click(screen.getByRole("button", { name: "Déplacer à 15 h 00" }));

    const request = posted(fetch, "/reschedule");
    expect(await request?.json()).toEqual({ starts_at: "2030-01-10T14:00:00.000Z" });
  });

  it("asks before cancelling, and posts nothing until confirmed", async () => {
    const fetch = apiReplies();
    renderChange();

    await userEvent.click(screen.getByRole("button", { name: /^Annuler/ }));
    expect(posted(fetch, "/cancel")).toBeUndefined();
    await userEvent.click(screen.getByRole("button", { name: "Oui, annuler" }));

    expect(posted(fetch, "/cancel")).toBeDefined();
  });

  it("says to call the secretariat when it is less than a day away", () => {
    renderChange({ ...ENCOUNTER, patientCanChange: false });

    expect(screen.getByText(/appelez le secrétariat/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Déplacer/ })).not.toBeInTheDocument();
  });

  it("offers nothing for a group class or a past appointment", () => {
    renderChange({ ...ENCOUNTER, kind: "group" });
    renderChange({ ...ENCOUNTER, startsAt: "2020-01-10T09:00:00Z", endsAt: "2020-01-10T09:45:00Z" });

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText(/secrétariat/)).not.toBeInTheDocument();
  });
});
