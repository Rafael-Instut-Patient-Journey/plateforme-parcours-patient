import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { EntryRequestsPage } from "./EntryRequestsPage";

const BASE = {
  referring_doctor: null,
  note: null,
  hdj_date: null,
  updated_at: "2030-01-08T09:00:00Z",
};

const REQUESTS = [
  {
    ...BASE,
    id: "r1",
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    route: "partner_physician",
    referring_doctor: "Dr Lou Exemple",
    received_on: "2030-01-06",
    note: "Joignable l’après-midi",
    status: "received",
    next_statuses: ["hdj_planned", "declined", "withdrawn"],
  },
  {
    ...BASE,
    id: "r2",
    patient_id: "p2",
    patient_name: "Sam Exemple",
    route: "website",
    received_on: "2030-01-07",
    status: "awaiting_commission",
    next_statuses: ["hdj_planned", "declined", "withdrawn"],
  },
  {
    ...BASE,
    id: "r3",
    patient_id: "p3",
    patient_name: "Noa Fictif",
    route: "institute_oncologist",
    received_on: "2030-01-02",
    status: "declined",
    next_statuses: [],
  },
];

type Call = { method: string; url: string; body?: unknown };

function mockApi(calls: Call[], patients: unknown[] = []) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request;
    const url = new URL(request.url).pathname;
    const body = request.method === "POST" ? await request.json() : undefined;
    calls.push({ method: request.method, url, body });
    if (url.endsWith("/patients/entry-requests") && request.method === "GET") return Response.json(REQUESTS);
    if (url.endsWith("/patients/entry-requests"))
      return Response.json({ ...REQUESTS[0], id: "r9", patient_name: "Alex Synthetic" }, { status: 201 });
    if (url.endsWith("/status")) return Response.json({ ...REQUESTS[0], status: "hdj_planned" });
    return Response.json(patients);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EntryRequestsPage />
    </QueryClientProvider>,
  );
}

describe("EntryRequestsPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists requests in progress with their route, status and next step", async () => {
    mockApi([]);
    renderPage();

    const row = (await screen.findByRole("link", { name: "Alex Synthetic" })).closest("li")!;
    expect(within(row).getByText("Médecin partenaire")).toBeInTheDocument();
    expect(within(row).getByText("Adressé par Dr Lou Exemple")).toBeInTheDocument();
    expect(within(row).getAllByText("Planifier l’HDJ").length).toBeGreaterThan(0);
    expect(screen.getByText("Décision de la commission")).toBeInTheDocument();
    // Closed requests wait behind their own tab.
    expect(screen.queryByText("Noa Fictif")).not.toBeInTheDocument();
    // Counted once, on the tab: no second strip repeating the same figures.
    expect(screen.getByRole("radio", { name: /En cours/ })).toHaveTextContent("En cours 2");
    expect(screen.queryByText("À traiter")).not.toBeInTheDocument();
  });

  it("shows closed requests on demand, without an action", async () => {
    mockApi([]);
    renderPage();

    await userEvent.click(await screen.findByRole("radio", { name: /Clôturées/ }));

    const row = screen.getByRole("link", { name: "Noa Fictif" }).closest("li")!;
    expect(within(row).getAllByText("Non retenue (décision de la commission)").length).toBeGreaterThan(0);
    expect(within(row).queryByRole("button")).not.toBeInTheDocument();
  });

  it("plans the HDJ with a date typed by hand, offering only the allowed steps", async () => {
    const calls: Call[] = [];
    mockApi(calls);
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Faire avancer la demande de Alex Synthetic" }));
    const form = screen.getByRole("form", { name: "Faire avancer la demande de Alex Synthetic" });
    expect(within(form).queryByRole("radio", { name: "Transmettre à la commission" })).not.toBeInTheDocument();
    // The step the row names is already chosen.
    expect(within(form).getByRole("radio", { name: "Planifier l’HDJ" })).toHaveAttribute("aria-checked", "true");
    await userEvent.type(within(form).getByLabelText("Date de l’HDJ"), "2030-01-20");
    await userEvent.click(within(form).getByRole("button", { name: "Confirmer" }));

    const post = calls.find((c) => c.url.endsWith("/r1/status"));
    expect(post?.body).toEqual({ status: "hdj_planned", hdj_date: "2030-01-20" });
  });

  it("records a request for a registered patient, with an administrative note only", async () => {
    const calls: Call[] = [];
    mockApi(calls, [
      { id: "p1", first_name: "Alex", last_name: "Synthetic", birth_date: "1975-05-05", email: null, phone: null },
    ]);
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Nouvelle demande" }));
    expect(screen.getByText(/Aucune information médicale/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Rechercher un patient"), "Alex");
    await userEvent.click(await screen.findByRole("radio", { name: /Alex Synthetic/ }));
    await userEvent.selectOptions(screen.getByLabelText("Voie d’entrée"), "website");
    await userEvent.type(screen.getByLabelText("Médecin adresseur (facultatif)"), "Dr Lou Exemple");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la demande" }));

    const post = calls.find((c) => c.method === "POST" && c.url.endsWith("/entry-requests"));
    expect(post?.body).toMatchObject({
      patient_id: "p1",
      route: "website",
      referring_doctor: "Dr Lou Exemple",
      note: null,
    });
    expect(await screen.findByText("Demande enregistrée pour Alex Synthetic.")).toBeInTheDocument();
  });

  it("asks for the patient before recording", async () => {
    const calls: Call[] = [];
    mockApi(calls);
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Nouvelle demande" }));
    await userEvent.selectOptions(screen.getByLabelText("Voie d’entrée"), "partner_institute");
    await userEvent.click(screen.getByRole("button", { name: "Enregistrer la demande" }));

    expect(screen.getByText("Choisissez le patient concerné dans les résultats.")).toBeInTheDocument();
    expect(calls.some((c) => c.method === "POST")).toBe(false);
  });

  it("shows the not-allowed state when the API refuses", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json({ detail: "no" }, { status: 403 }));
    renderPage();

    expect(await screen.findByText("Vous n’avez pas accès à cette page.")).toBeInTheDocument();
  });
});
