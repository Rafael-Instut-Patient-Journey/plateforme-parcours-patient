import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AccountsPage } from "./AccountsPage";

const ACCOUNTS = [
  { id: "u1", email: "accueil@example.com", full_name: "Alex Synthetic", role: "secretary", discipline: null },
  { id: "u2", email: "pro@example.com", full_name: "Sam Exemple", role: "professional", discipline: "Yoga" },
];

function mockAccounts(accounts: object[]) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
    Response.json((input as Request).url.endsWith("/auth/users") ? accounts : []),
  );
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <AccountsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("AccountsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists each account with its role, in the colours of its space", async () => {
    mockAccounts(ACCOUNTS);
    renderPage();

    const reception = (await screen.findByRole("heading", { name: "Alex Synthetic" })).closest("article");
    const practitioner = screen.getByRole("heading", { name: "Sam Exemple" }).closest("article");

    expect(reception).toHaveAttribute("data-space", "desk");
    expect(practitioner).toHaveAttribute("data-space", "thera");
    expect(screen.getByText("Yoga")).toBeInTheDocument();
  });

  it("filters accounts by name without changing the directory data", async () => {
    mockAccounts(ACCOUNTS);
    renderPage();
    await screen.findByRole("heading", { name: "Alex Synthetic" });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Sam" } });
    expect(screen.getByRole("heading", { name: "Sam Exemple" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Alex Synthetic" })).not.toBeInTheDocument();
  });

  it("filters the directory by role", async () => {
    mockAccounts(ACCOUNTS);
    renderPage();
    await screen.findByRole("heading", { name: "Alex Synthetic" });
    fireEvent.change(screen.getByRole("combobox", { name: "Rôle" }), { target: { value: "professional" } });
    expect(screen.getByRole("heading", { name: "Sam Exemple" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Alex Synthetic" })).not.toBeInTheDocument();
  });

  it("says so when there is no account", async () => {
    mockAccounts([]);
    renderPage();

    expect(await screen.findByText(/aucun compte/i)).toBeInTheDocument();
  });
});
