import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { WaitlistEntry } from "../../../api/scheduling";
import { WaitlistPage } from "./WaitlistPage";
import { WaitlistSection } from "./WaitlistSection";

const ENTRY: WaitlistEntry = {
  id: "w1",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  professional_id: "u1",
  professional_name: "Jordan Praticien",
  professional_discipline: "Sophrologie",
  minutes: 45,
  note: "Matins seulement",
  status: "waiting",
  created_at: "2030-01-02T09:00:00Z",
  open_offers: 1,
};
const LIST: WaitlistEntry[] = [
  ENTRY,
  { ...ENTRY, id: "w2", patient_id: "p2", patient_name: "Sam Exemple", note: null, open_offers: 0 },
  { ...ENTRY, id: "w3", professional_id: "u2", professional_name: "Robin Kiné", professional_discipline: null },
];
const TEAM = [
  { user_id: "u1", full_name: "Jordan Praticien", role: "professional", discipline: "Sophrologie" },
  { user_id: "u3", full_name: "Charlie Diet", role: "professional", discipline: "Diététique" },
];

function replies(list: WaitlistEntry[]) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request;
    if (request.method !== "GET") return new Response(null, { status: request.method === "DELETE" ? 204 : 201 });
    return Response.json(request.url.includes("/members") ? TEAM : list);
  });
}

function sent(fetch: ReturnType<typeof replies>, method: string): Request | undefined {
  return fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === method);
}

function renderWith(ui: React.ReactNode) {
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);
}

describe("WaitlistPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists who waits, one queue per practitioner, with the offers already made", async () => {
    replies(LIST);
    renderWith(<WaitlistPage />);

    const jordan = await screen.findByRole("region", { name: "Jordan Praticien" });
    expect(within(jordan).getAllByRole("listitem")).toHaveLength(2);
    expect(within(jordan).getByText("1 créneau proposé")).toBeInTheDocument();
    expect(within(jordan).getByText("Matins seulement")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Robin Kiné" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Fiche de Sam Exemple" })).toHaveAttribute("href", "/accueil/patients/p2");
  });

  it("takes a patient off the list", async () => {
    const fetch = replies([ENTRY]);
    renderWith(<WaitlistPage />);

    await userEvent.click(
      await screen.findByRole("button", { name: "Retirer Alex Synthetic de la liste d’attente de Jordan Praticien" }),
    );

    expect(sent(fetch, "DELETE")?.url).toMatch(/\/waitlist\/w1$/);
  });

  it("says nobody waits when the list is empty", async () => {
    replies([]);
    renderWith(<WaitlistPage />);

    expect(await screen.findByText("Personne n’attend")).toBeInTheDocument();
  });
});

describe("WaitlistSection", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows whom the patient waits for and adds them to another practitioner's list", async () => {
    const fetch = replies(LIST);
    renderWith(<WaitlistSection patientId="p1" />);

    expect(await screen.findByText("Attend Jordan Praticien")).toBeInTheDocument();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Mettre en attente" }));
    const practitioner = screen.getByRole("combobox", { name: /Praticien attendu/ });
    // Someone the patient already waits for isn't offered twice.
    await screen.findByRole("option", { name: /Charlie Diet/ });
    expect(within(practitioner).queryByRole("option", { name: /Jordan Praticien/ })).toBeNull();
    await userEvent.selectOptions(practitioner, "u3");
    await userEvent.click(screen.getByRole("button", { name: "Mettre en attente" }));

    expect(await sent(fetch, "POST")?.json()).toEqual({
      patient_id: "p1",
      professional_id: "u3",
      minutes: 45,
      note: "",
    });
    expect(await screen.findByText("Ajouté à la liste d’attente.")).toBeInTheDocument();
  });

  it("offers no form once the patient waits for everyone in their care team", async () => {
    replies([ENTRY, { ...ENTRY, id: "w4", professional_id: "u3", professional_name: "Charlie Diet" }]);
    renderWith(<WaitlistSection patientId="p1" />);

    expect(await screen.findByText("Attend Charlie Diet")).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.queryByRole("button", { name: "Mettre en attente" })).toBeNull());
  });
});
