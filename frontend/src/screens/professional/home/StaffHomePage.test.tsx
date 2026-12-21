import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { session } from "../../../api/core/session";
import { StaffHomePage } from "./StaffHomePage";

const COORDINATOR = { id: "u1", email: "c@example.com", full_name: "Claire Coordination", role: "coordinator" };
const PRACTITIONER = {
  id: "u1",
  email: "p@example.com",
  full_name: "Sacha Praticien",
  role: "professional",
  discipline: "Sophrologie",
};
// 10 January 2030 is a Thursday; the clock is set to 08:00 UTC (09:00 in Paris) that day.
const NOW = new Date("2030-01-10T08:00:00Z");
const appointment = (id: string, name: string, start: string, end: string, status: string) => ({
  id,
  patient_id: `p-${id}`,
  patient_name: name,
  professional_id: "u1",
  professional_name: "Sacha Praticien",
  starts_at: start,
  ends_at: end,
  status,
});
const APPOINTMENTS = [
  appointment("a0", "Lou Synthétique", "2030-01-10T07:00:00Z", "2030-01-10T07:45:00Z", "done"),
  appointment("a1", "Alex Exemple", "2030-01-10T09:30:00Z", "2030-01-10T10:15:00Z", "scheduled"),
  appointment("a2", "Charlie Fictif", "2030-01-10T10:30:00Z", "2030-01-10T11:15:00Z", "scheduled"),
];
const GROUP = {
  id: "g1",
  professional_id: "u1",
  professional_name: "Sacha Praticien",
  title: "Atelier collectif",
  starts_at: "2030-01-10T13:00:00Z",
  ends_at: "2030-01-10T14:00:00Z",
  capacity: 10,
  enrolled: 6,
  status: "scheduled",
};
const TASKS = [
  {
    id: "t1",
    title: "Convocation bilan",
    note: null,
    patient_id: "p1",
    patient_name: "Alex Exemple",
    assigned_to: "u1",
    assigned_to_name: "Claire Coordination",
    created_by: "u2",
    created_by_name: "Nadia Synthétique",
    priority: "high",
    status: "todo",
    due_on: "2030-01-12",
  },
  { id: "t2", title: "Déjà fait", patient_name: null, status: "done", priority: "low", due_on: null },
];
const NEEDS = [
  {
    id: "n1",
    pathway_id: "pw1",
    patient_id: "p3",
    patient_name: "Sam Synthétique",
    raised_by_name: "Julie Fictive",
    raised_at: "2030-01-09T08:00:00Z",
    note: "Souhaite une séance de plus.",
    resolved_at: null,
  },
];
const LED = [
  {
    id: "pw1",
    patient_id: "p3",
    patient_name: "Sam Synthétique",
    opened_at: "2029-10-01T08:00:00Z",
    next_milestone: "review",
    next_due_on: "2030-01-20",
  },
  {
    id: "pw2",
    patient_id: "p4",
    patient_name: "Robin Exemple",
    opened_at: "2029-12-01T08:00:00Z",
    next_milestone: "final",
    next_due_on: "2030-06-01",
  },
];
const UNRATED = [{ appointment_id: "old", starts_at: "2030-01-03T09:00:00Z", professional_id: "u1", coping: null }];

function mockApi(me: object, tasks: object[] = TASKS, appointments: object[] = APPOINTMENTS) {
  return vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.endsWith("/auth/me")) return Response.json(me);
    if (url.includes("/appointments/mine")) return Response.json(appointments);
    if (url.includes("/group-sessions")) return Response.json([GROUP]);
    if (url.includes("/sessions")) return Response.json(UNRATED);
    if (url.includes("/tasks")) return Response.json(tasks);
    if (url.includes("/notifications")) return Response.json({ unread: 3, items: [] });
    if (url.includes("/needs")) return Response.json(NEEDS);
    if (url.includes("/pathways/led")) return Response.json(LED);
    return Response.json([]);
  });
}

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <StaffHomePage />
    </QueryClientProvider>,
  );
}

describe("StaffHomePage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    session.start("test-token");
  });
  afterEach(() => {
    session.end();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("for a practitioner", () => {
    it("puts the next consultation first, with what to prepare", async () => {
      mockApi(PRACTITIONER);
      renderPage();

      const next = await screen.findByRole("region", { name: /^Prochaine consultation/ });
      expect(within(next).getByText("Alex Exemple")).toBeInTheDocument();
      expect(within(next).getByText("Sophrologie · Consultation individuelle")).toBeInTheDocument();
      expect(within(next).getByRole("link", { name: "Préparer la consultation de Alex Exemple" })).toHaveAttribute(
        "href",
        "/pro/patients/p-a1",
      );
      expect(await within(next).findByRole("link", { name: "Une séance précédente reste à évaluer" })).toHaveAttribute(
        "href",
        "/pro/patients/p-a1#session-old",
      );
    });

    it("puts the consultation in session first, even past its planned end", async () => {
      const inSession = [
        appointment("a0", "Lou Synthétique", "2030-01-10T06:00:00Z", "2030-01-10T06:45:00Z", "done"),
        appointment("a1", "Alex Exemple", "2030-01-10T07:00:00Z", "2030-01-10T07:45:00Z", "in_session"),
        appointment("a2", "Charlie Fictif", "2030-01-10T10:30:00Z", "2030-01-10T11:15:00Z", "scheduled"),
      ];
      mockApi(PRACTITIONER, TASKS, inSession);
      renderPage();

      const current = await screen.findByRole("region", { name: /^Consultation en cours/ });
      expect(within(current).getByText("Alex Exemple")).toBeInTheDocument();
      expect(within(current).getByText("Charlie Fictif")).toBeInTheDocument();
      expect(screen.queryByText(/Aucune consultation à venir/)).not.toBeInTheDocument();
    });

    it("says the day is over when today's consultations are all closed", async () => {
      const over = [appointment("a0", "Lou Synthétique", "2030-01-10T06:00:00Z", "2030-01-10T06:45:00Z", "done")];
      mockApi(PRACTITIONER, TASKS, over);
      renderPage();

      const focus = await screen.findByRole("region", { name: "Dernière consultation du jour terminée" });
      expect(focus).toHaveTextContent("Lou Synthétique");
      expect(within(focus).getByRole("link", { name: "Voir mon planning" })).toHaveAttribute("href", "/pro");
    });

    it("draws the day as a timeline with clear states, group sessions included", async () => {
      mockApi(PRACTITIONER);
      renderPage();

      const day = await screen.findByRole("region", { name: "Aujourd’hui" });
      const rows = await within(day).findAllByRole("listitem");
      const sessions = rows.filter((row) => row.dataset.state);
      expect(sessions.map((row) => row.dataset.state)).toEqual(["past", "next", "later", "later"]);
      expect(within(sessions[0]).getByText("Terminé")).toBeInTheDocument();
      expect(within(sessions[0]).getByRole("link", { name: "Évaluer la séance de Lou Synthétique" })).toHaveAttribute(
        "href",
        "/pro/patients/p-a0#session-a0",
      );
      expect(within(sessions[1]).getByText("À suivre")).toBeInTheDocument();
      expect(within(sessions[2]).getByText("Prévu")).toBeInTheDocument();
      expect(within(sessions[3]).getByText("Atelier collectif")).toBeInTheDocument();
      expect(within(sessions[3]).getByText("Séance de groupe")).toBeInTheDocument();
    });

    it("marks today in the week strip and lists what is waiting once", async () => {
      mockApi(PRACTITIONER);
      renderPage();

      const week = await screen.findByRole("group", { name: "Jours de la semaine" });
      const today = await within(week).findByRole("button", {
        pressed: true,
        name: /jeudi 10 janvier · Aujourd’hui · 4 séances/,
      });
      expect(today).toHaveAttribute("aria-current", "date");
      const todo = screen.getByRole("region", { name: "À traiter" });
      expect(await within(todo).findByText("Convocation bilan")).toBeInTheDocument();
      expect(within(todo).queryByText("Déjà fait")).not.toBeInTheDocument();
      expect(within(todo).getByRole("link", { name: /3 notifications non lues/ })).toHaveAttribute(
        "href",
        "/notifications",
      );
    });

    it("does not ask for flagged needs or pathways", async () => {
      const fetch = mockApi(PRACTITIONER);
      renderPage();

      await screen.findByRole("link", { name: /3 notifications non lues/ });
      const urls = fetch.mock.calls.map(([input]) => (input as Request).url);
      expect(urls.some((u) => u.includes("/needs"))).toBe(false);
      expect(urls.some((u) => u.includes("/pathways/led"))).toBe(false);
    });
  });

  describe("for a coordinator", () => {
    it("shows real figures, unknown ones as a dash rather than zero", async () => {
      mockApi(COORDINATOR);
      renderPage();

      const figures = await screen.findByRole("region", { name: "Vue d’ensemble" });
      expect(await within(figures).findByRole("link", { name: "2 Mes parcours actifs" })).toHaveAttribute(
        "href",
        "/pro/parcours",
      );
      expect(within(figures).getByRole("link", { name: "1 Tâches à traiter" })).toBeInTheDocument();
      expect(within(figures).getByRole("link", { name: "1 Besoins signalés" })).toBeInTheDocument();
      expect(within(figures).getByRole("link", { name: "1 Bilans dans les 30 jours" })).toBeInTheDocument();
    });

    it("merges tasks, needs and upcoming reviews into one work list", async () => {
      mockApi(COORDINATOR);
      renderPage();

      const work = await screen.findByRole("region", { name: "Liste de travail" });
      const rows = await within(work).findAllByRole("link", { name: /Synthétique|Exemple/ });
      expect(rows.map((row) => row.getAttribute("href"))).toEqual([
        "/pro/patients/p1",
        "/pro/besoins",
        "/pro/patients/p3#parcours",
      ]);
      expect(within(rows[0]).getByText("Haute")).toBeInTheDocument();
      expect(within(rows[0]).getByText("Nadia Synthétique")).toBeInTheDocument();
      expect(within(rows[1]).getByText("Julie Fictive")).toBeInTheDocument();
      expect(within(rows[2]).getByText("Bilan de suivi")).toBeInTheDocument();
      expect(within(work).queryByText("Déjà fait")).not.toBeInTheDocument();
    });

    it("says so when there is nothing to handle", async () => {
      vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
        const url = (input as Request).url;
        if (url.endsWith("/auth/me")) return Response.json(COORDINATOR);
        if (url.includes("/pathways/led")) return Response.json([]);
        return Response.json([]);
      });
      renderPage();

      expect(await screen.findByText("Rien à traiter pour l’instant.")).toBeInTheDocument();
    });
  });
});
