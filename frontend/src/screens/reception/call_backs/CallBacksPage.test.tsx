import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CallBacksPage } from "./CallBacksPage";

const CALL_BACKS = [
  {
    patient_id: "p1",
    patient_name: "Alex Synthetic",
    phone: "0612345678",
    missed: 2,
    last_missed_at: "2030-01-08T09:00:00Z",
    next_appointment_at: null,
    attempts: [
      {
        id: "a1",
        patient_id: "p1",
        called_at: "2030-01-09T10:00:00Z",
        called_by_name: "Marie Accueil",
        outcome: "no_answer",
        note: "Rappeler après 17 h",
      },
    ],
    follow_up: { status: "possibly_lost", reasons: ["missed_in_a_row"], decided_at: null, decided_by_name: null },
  },
  {
    patient_id: "p2",
    patient_name: "Sam Exemple",
    phone: null,
    missed: 1,
    last_missed_at: "2030-01-05T09:00:00Z",
    next_appointment_at: "2030-01-15T13:00:00Z",
    attempts: [],
    follow_up: null,
  },
];

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CallBacksPage />
    </QueryClientProvider>,
  );
}

describe("CallBacksPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("lists who to call, with a call button and whether anything is booked", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(CALL_BACKS));
    renderPage();

    expect(await screen.findByText("2 absences")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Appeler Alex Synthetic" })).toHaveAttribute("href", "tel:0612345678");
    expect(screen.getByText(/Aucun rendez-vous prévu/)).toBeInTheDocument();
    expect(screen.getByText("Pas de téléphone enregistré")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Fiche de Sam Exemple" })).toHaveAttribute("href", "/accueil/patients/p2");
    // Nobody booked comes first, apart from those already rebooked.
    const [unbooked, rebooked] = screen.getAllByRole("region");
    expect(unbooked).toHaveAccessibleName("Aucun rendez-vous prévu");
    expect(within(unbooked).getByText("Alex Synthetic")).toBeInTheDocument();
    expect(rebooked).toHaveAccessibleName("Rendez-vous déjà repris");
    expect(within(rebooked).getByText("Sam Exemple")).toBeInTheDocument();
  });

  it("shows the calls made so far and the lost-to-follow-up flag", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(CALL_BACKS));
    renderPage();

    expect(await screen.findByText(/1 appel · dernier le .* : Pas de réponse/)).toBeInTheDocument();
    expect(screen.getByText("Perdu de vue ?")).toBeInTheDocument();
    expect(screen.getByText("Absences consécutives, rien de prévu")).toBeInTheDocument();
    expect(screen.getByText("Aucun appel noté.")).toBeInTheDocument();
  });

  it("logs a call with its outcome and an administrative note", async () => {
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        (input as Request).method === "POST" ? Response.json(CALL_BACKS[0].attempts[0]) : Response.json(CALL_BACKS),
      );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Noter un appel pour Alex Synthetic/ }));
    expect(screen.getByText("Rappeler après 17 h")).toBeInTheDocument();
    expect(screen.getByText(/Aucune information médicale/)).toBeInTheDocument();
    // Saving waits for the outcome, and the reason is given next to the button.
    expect(screen.getByRole("button", { name: /Enregistrer l’appel/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Enregistrer l’appel/ })).toHaveAccessibleDescription(
      "Choisissez comment s’est passé l’appel.",
    );
    await userEvent.click(screen.getByRole("radio", { name: "Message laissé" }));
    await userEvent.type(screen.getByLabelText("Note (facultatif)"), "Rappeler lundi");
    await userEvent.click(screen.getByRole("button", { name: /Enregistrer l’appel/ }));

    expect(await screen.findByText("Appel enregistré.")).toBeInTheDocument();
    const post = fetch.mock.calls.map(([input]) => input as Request).find((r) => r.method === "POST");
    expect(post?.url).toMatch(/\/reception\/call-attempts$/);
    expect(await post!.json()).toEqual({ patient_id: "p1", outcome: "message_left", note: "Rappeler lundi" });
  });

  it("limits the note to the length the server accepts", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(CALL_BACKS));
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Noter un appel pour Alex Synthetic/ }));

    expect(screen.getByLabelText("Note (facultatif)")).toHaveAttribute("maxLength", "200");
  });

  it("says so when nobody needs a call", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json([]));
    renderPage();

    expect(await screen.findByText("Personne à rappeler.")).toBeInTheDocument();
  });

  it("exports the list as a spreadsheet file", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(CALL_BACKS));
    let saved: Blob | undefined;
    URL.createObjectURL = vi.fn((blob: Blob) => {
      saved = blob;
      return "blob:x";
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderPage();

    // Occasional office work: behind "Plus d’actions", so calling stays first.
    await userEvent.click(await screen.findByRole("button", { name: "Plus d’actions" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Exporter (Excel)" }));

    expect(click).toHaveBeenCalled();
    const text = await saved!.text();
    expect(text).toContain("Patient;Téléphone;Absences;Dernière absence;Prochain rendez-vous");
    expect(text).toContain("Alex Synthetic;06 12 34 56 78;2;");
    expect(text).toContain("Rien de prévu");
  });
});
