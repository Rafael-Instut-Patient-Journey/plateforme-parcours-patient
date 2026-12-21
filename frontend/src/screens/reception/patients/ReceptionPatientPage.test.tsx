import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setTestUrl, TestRoutes } from "@/test/router";

import { session } from "../../../api/core/session";
import { ReceptionPatientPage } from "./ReceptionPatientPage";

const PATIENT = {
  id: "p1",
  first_name: "Alex",
  last_name: "Synthetic",
  birth_date: "1960-06-15",
  email: null,
  phone: "+33612345678",
  user_id: null,
  has_account: false,
};
const TEAM = [
  { assignment_id: "a1", user_id: "c1", full_name: "Inès Coordination", role: "coordinator", discipline: null },
  { assignment_id: "a2", user_id: "u2", full_name: "Jordan Praticien", role: "professional", discipline: "Yoga" },
];

function renderPage() {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const { url } = input as Request;
    if (url.endsWith("/auth/me")) return Response.json({ id: "s1", full_name: "Marie Accueil", role: "secretary" });
    if (url.endsWith("/v1/patients/p1")) return Response.json(PATIENT);
    if (url.includes("/care-team/")) return Response.json(TEAM);
    if (url.includes("/charter")) return Response.json({ current: null, history: [] });
    return Response.json([]);
  });
  setTestUrl("/accueil/patients/p1");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TestRoutes routes={{ "/accueil/patients/:patientId": <ReceptionPatientPage /> }} />
    </QueryClientProvider>,
  );
}

describe("ReceptionPatientPage", () => {
  beforeEach(() => session.start("test-token"));
  afterEach(() => {
    session.end();
    vi.restoreAllMocks();
  });

  it("shows where things stand, with every form put away", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Alex Synthetic" })).toBeInTheDocument();
    expect(await screen.findByText(/suivi·e par Inès Coordination/)).toBeInTheDocument();
    expect(await screen.findByText("Ce patient n’est sur aucune liste d’attente.")).toBeInTheDocument();
    expect(await screen.findByText("Aucun appel noté.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+33 6 12 34 56 78" })).toHaveAttribute("href", "tel:+33612345678");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("books for this patient in a dialog, straight on the first choice", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Prendre un rendez-vous" }));

    const dialog = screen.getByRole("dialog", { name: "Nouveau rendez-vous" });
    expect(within(dialog).getByText(/Alex Synthetic/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/^Avec/)).toHaveFocus();
  });
});
