import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { setTestUrl, TestRoutes } from "@/test/router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { session } from "../../../api/core/session";
import { LoginPage } from "./LoginPage";

function renderLogin(url = "/connexion") {
  setTestUrl(url);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TestRoutes routes={{ "/connexion": <LoginPage />, "/": <p>Accueil</p> }} />
    </QueryClientProvider>,
  );
}

const QUICK_ACCOUNTS = "/api/v1/auth/quick-login/accounts";

/** Answer each API call by its address; quick login is off (no accounts) unless listed. */
function apiReplies(replies: Record<string, () => Response>) {
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const { pathname } = new URL((input as Request).url);
    return Promise.resolve((replies[pathname] ?? (() => Response.json([])))());
  });
}

async function submit(email: string, password: string) {
  await userEvent.type(screen.getByLabelText("Adresse e-mail"), email);
  await userEvent.type(screen.getByLabelText("Mot de passe"), password);
  await userEvent.click(screen.getByRole("button", { name: "Se connecter" }));
}

describe("LoginPage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    session.end();
  });

  it("logs in and goes to the home page", async () => {
    apiReplies({ "/api/v1/auth/login": () => Response.json({ access_token: "tok", token_type: "bearer" }) });
    renderLogin();

    await submit("alex@example.com", "synthetic-password-1");

    expect(await screen.findByText("Accueil")).toBeInTheDocument();
    expect(session.getToken()).toBe("tok");
  });

  it("welcomes every patient, not only those after cancer", async () => {
    apiReplies({});
    renderLogin();

    expect(
      await screen.findByText("Un espace partagé pour les patients et les équipes qui les accompagnent."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/cancer/i)).not.toBeInTheDocument();
  });

  it("says so when the email or password is wrong", async () => {
    apiReplies({ "/api/v1/auth/login": () => Response.json({ detail: "Invalid" }, { status: 401 }) });
    renderLogin();

    await submit("alex@example.com", "wrong-password");

    expect(await screen.findByText("E-mail ou mot de passe incorrect.")).toBeInTheDocument();
    expect(session.getToken()).toBeNull();
  });

  it("offers the test scenarios on the login page itself", async () => {
    apiReplies({ "/api/v1/scenarios": () => Response.json([{ key: "reception_day", role: "secretary" }]) });
    renderLogin();

    expect(await screen.findByRole("heading", { name: "Essayer Cordi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Démarrer : Une journée à l’accueil" })).toBeInTheDocument();
  });

  it("tells a returning user their session expired", async () => {
    apiReplies({});
    renderLogin("/connexion?session=expiree");

    expect(await screen.findByRole("status")).toHaveTextContent("Votre session a expiré. Reconnectez-vous.");
  });

  it("keeps the illustration out of the accessibility tree and still under reduced motion", async () => {
    apiReplies({});
    renderLogin();

    const heading = await screen.findByRole("heading", { name: "Votre parcours, ensemble." });
    const picture = heading.closest("section")?.querySelector("svg");

    expect(picture).toHaveAttribute("aria-hidden", "true");
    expect(picture?.querySelector("style")?.textContent).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{ \.cj-draw, \.cj-pop \{ animation: none; \} \}/,
    );
  });

  it("offers no quick login when the API lists no accounts", async () => {
    apiReplies({});
    renderLogin();

    await screen.findByLabelText("Adresse e-mail");

    expect(screen.queryByRole("heading", { name: "Essayer Cordi" })).not.toBeInTheDocument();
  });

  it("logs in as the profile chosen in the quick login list", async () => {
    apiReplies({
      [QUICK_ACCOUNTS]: () =>
        Response.json([{ id: "user-1", full_name: "Alex Synthetic", role: "secretary", discipline: null }]),
      "/api/v1/auth/quick-login": () => Response.json({ access_token: "quick-tok", token_type: "bearer" }),
    });
    renderLogin();

    await userEvent.click(await screen.findByRole("button", { name: /Alex Synthetic/ }));

    expect(await screen.findByText("Accueil")).toBeInTheDocument();
    expect(session.getToken()).toBe("quick-tok");
  });
});
