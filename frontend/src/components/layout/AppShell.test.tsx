import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import { afterEach, describe, expect, it, vi } from "vitest";

import { setTestUrl, TestRoutes } from "@/test/router";

import { AppShell } from "./AppShell";

function renderShell() {
  setTestUrl("/a");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AppShell>
        <TestRoutes routes={{ "/a": <Link href="/b">Page suivante</Link>, "/b": <h1>Page B</h1> }} />
      </AppShell>
    </QueryClientProvider>,
  );
}

describe("AppShell", () => {
  afterEach(() => vi.restoreAllMocks());

  it("opens each new page at the top, with focus on it but without scrolling down", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([]));
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    renderShell();

    await userEvent.click(await screen.findByRole("link", { name: "Page suivante" }));

    expect(await screen.findByRole("heading", { name: "Page B" })).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });
});
