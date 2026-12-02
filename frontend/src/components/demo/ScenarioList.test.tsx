import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { paths } from "@/lib/paths";
import { setTestUrl, TestRoutes } from "@/test/router";

import { session } from "../../api/core/session";
import { ScenarioList } from "./ScenarioList";

function renderList() {
  setTestUrl(paths.login);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TestRoutes
        routes={{
          [paths.login]: <ScenarioList scenarios={[{ key: "reception_day", role: "secretary" }]} compact />,
          [paths.reception.board]: <p>Tableau de l’accueil</p>,
        }}
      />
    </QueryClientProvider>,
  );
}

function apiReplies(replies: Record<string, () => Response>) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const { pathname } = new URL((input as Request).url);
    return Promise.resolve(replies[pathname]());
  });
}

describe("ScenarioList", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    session.end();
  });

  it("starts a scenario, logs the tester in and opens its first screen", async () => {
    apiReplies({
      "/api/v1/scenarios/reception_day/runs": () =>
        Response.json(
          { access_token: "run-tok", token_type: "bearer", role: "secretary", code: "3F2A1B" },
          { status: 201 },
        ),
    });
    renderList();

    await userEvent.click(screen.getByRole("button", { name: "Démarrer : Une journée à l’accueil" }));

    expect(await screen.findByText("Tableau de l’accueil")).toBeInTheDocument();
    expect(session.getToken()).toBe("run-tok");
  });

  it("says so when a scenario cannot be started", async () => {
    apiReplies({
      "/api/v1/scenarios/reception_day/runs": () => Response.json({ detail: "off" }, { status: 403 }),
    });
    renderList();

    await userEvent.click(screen.getByRole("button", { name: "Démarrer : Une journée à l’accueil" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Le scénario n’a pas pu démarrer");
    expect(session.getToken()).toBeNull();
  });
});
