import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { session } from "../../api/core/session";
import { setTestUrl } from "@/test/router";

import { AppShell } from "./AppShell";
import { RequireAuth } from "./RequireAuth";

const ALEX = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "alex@example.test",
  full_name: "Alex Synthetic",
  role: "patient",
};

/** /auth/me answers with each status in turn (the last one repeats); every other call gets an empty list. */
function mockMe(...statuses: number[]) {
  const calls: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.includes("/api/v1/auth/me")) return Response.json([]);
    const status = statuses[Math.min(calls.length, statuses.length - 1)];
    calls.push(url);
    return status === 200 ? Response.json(ALEX) : Response.json({ detail: "Server error" }, { status });
  });
  return calls;
}

function renderProtectedPage() {
  setTestUrl("/patient");
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AppShell>
        <RequireAuth roles={["patient"]}>
          <h1>Mon espace</h1>
        </RequireAuth>
      </AppShell>
    </QueryClientProvider>,
  );
}

describe("RequireAuth", () => {
  beforeEach(() => session.start("synthetic-token"));
  afterEach(() => {
    session.end();
    vi.restoreAllMocks();
  });

  it("keeps the session when the account can't be loaded, and opens the space once a retry works", async () => {
    const calls = mockMe(500, 200);
    renderProtectedPage();

    expect(await screen.findByText("Votre espace n’a pas pu s’ouvrir.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Se connecter" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Se déconnecter" })).toBeInTheDocument();
    expect(session.getToken()).toBe("synthetic-token");

    await userEvent.click(screen.getByRole("button", { name: "Réessayer" }));

    expect(await screen.findByRole("heading", { name: "Mon espace" })).toBeInTheDocument();
    expect(screen.queryByText("Votre espace n’a pas pu s’ouvrir.")).not.toBeInTheDocument();
    expect(calls).toHaveLength(2);
  });

  it("treats a lost network like a server error, never like being signed out", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    renderProtectedPage();

    expect(await screen.findByText("Votre espace n’a pas pu s’ouvrir.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Se connecter" })).not.toBeInTheDocument();
    expect(session.getToken()).toBe("synthetic-token");
  });
});
