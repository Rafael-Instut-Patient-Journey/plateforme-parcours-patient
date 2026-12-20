import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Appointment } from "../../../api/scheduling";
import { AppointmentCard, phoneSteps } from "./AppointmentCard";
import { actionsFor } from "./board";

const NOW = new Date("2030-01-10T12:00:00Z");

function appointment(overrides: Partial<Appointment>): Appointment {
  return {
    id: "a1",
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    professional_id: "u1",
    professional_name: "Jordan Praticien",
    starts_at: "2030-01-10T11:00:00Z",
    ends_at: "2030-01-10T11:45:00Z",
    kind: "on_site",
    status: "scheduled",
    patient_can_change: false,
    ...overrides,
  };
}

function renderCard(a: Appointment, room?: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ul>
        <AppointmentCard appointment={a} now={NOW} live actions={actionsFor(a, "today", NOW)} room={room} />
      </ul>
    </QueryClientProvider>,
  );
}

describe("AppointmentCard", () => {
  it("flags a patient who said from their phone that they've arrived, for reception to confirm", () => {
    renderCard(appointment({ starts_at: "2030-01-10T12:10:00Z", patient_reported_at: "2030-01-10T11:58:00Z" }));

    expect(screen.getByText("Signale son arrivée · 12 h 58 · à confirmer")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Arrivé/ })).toBeInTheDocument();
  });

  it("shows the confirmed room next to the practitioner", () => {
    renderCard(appointment({}), "Cabinet 1");

    expect(screen.getByText(/avec Jordan Praticien · Cabinet 1/)).toBeInTheDocument();
  });

  it("never checks in a phone session: it is called or closed instead", () => {
    renderCard(appointment({ kind: "phone" }));

    expect(screen.getByText("Par téléphone")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Arrivé/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Appeler/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Terminé/ })).toBeInTheDocument();
    // Nobody is expected at the desk, so a phone session is never shown as late.
    expect(screen.queryByText(/En retard/)).not.toBeInTheDocument();
  });

  it("checks in an on-site patient as before, with no phone mark", () => {
    renderCard(appointment({}));

    expect(screen.queryByText("Par téléphone")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Arrivé/ })).toBeInTheDocument();
    expect(screen.getByText(/En retard/)).toBeInTheDocument();
  });

  it("undoes a started call back to scheduled, not to the waiting room", () => {
    const steps = phoneSteps(actionsFor(appointment({ status: "in_session" }), "today", NOW));

    expect(steps.map((s) => s.status)).toEqual(["done", "scheduled"]);
  });
});
