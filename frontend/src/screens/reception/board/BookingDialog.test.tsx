import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BookingDialog } from "./BookingDialog";

const PATIENTS = [
  { id: "p1", first_name: "Alex", last_name: "Synthetic", birth_date: "1975-05-05", email: null, phone: null },
];
const TEAM = [
  { assignment_id: "a1", user_id: "u1", full_name: "Jordan Praticien", role: "professional", discipline: "Yoga" },
];

function mockApi(searches: string[]) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = new URL((input as Request).url);
    if (url.pathname.endsWith("/patients")) {
      searches.push(url.searchParams.get("search") ?? "");
      return Response.json(PATIENTS);
    }
    return Response.json(TEAM);
  });
}

function renderDialog() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingDialog day="2099-03-04" />
    </QueryClientProvider>,
  );
}

describe("BookingDialog", () => {
  afterEach(() => vi.restoreAllMocks());

  it("books from the board: finds the patient, then opens the booking form for them", async () => {
    const searches: string[] = [];
    mockApi(searches);
    renderDialog();

    await userEvent.click(screen.getByRole("button", { name: "Nouveau rendez-vous" }));
    const search = screen.getByRole("searchbox", { name: "Rechercher par nom ou téléphone" });
    expect(search).toHaveFocus();
    await userEvent.type(search, "Alex");
    await userEvent.click(await screen.findByRole("button", { name: /Alex Synthetic/ }));

    expect(screen.getByText("Pour")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ouvrir le dossier" })).toHaveAttribute("href", "/accueil/patients/p1");
    expect(await screen.findByRole("option", { name: "Jordan Praticien · Yoga" })).toBeInTheDocument();
    // The form opens on the day reception is looking at.
    expect(screen.getByLabelText("Date")).toHaveValue("2099-03-04");
    expect(searches).not.toContain("");
  });

  it("goes back to the search to change patient", async () => {
    mockApi([]);
    renderDialog();

    await userEvent.click(screen.getByRole("button", { name: "Nouveau rendez-vous" }));
    await userEvent.type(screen.getByRole("searchbox"), "Alex");
    await userEvent.click(await screen.findByRole("button", { name: /Alex Synthetic/ }));
    await userEvent.click(screen.getByRole("button", { name: "Changer de patient" }));

    expect(screen.getByRole("searchbox")).toHaveValue("Alex");
    expect(screen.queryByLabelText("Avec")).not.toBeInTheDocument();
  });
});
