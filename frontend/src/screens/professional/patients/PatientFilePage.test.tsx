import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { setTestUrl, TestRoutes } from "@/test/router";

import { session } from "../../../api/core/session";
import { ageOn, PatientFilePage } from "./PatientFilePage";

const ADMINISTRATIVE = {
  id: "p1",
  first_name: "Alex",
  last_name: "Synthetic",
  birth_date: "1960-06-15",
  email: "alex@example.com",
  phone: "0600000000",
  user_id: null,
  has_account: false,
};
const PATHWAY = {
  id: "pw1",
  patient_id: "p1",
  coordinator_id: "c1",
  coordinator_name: "Inès Coordination",
  status: "open",
  opened_at: "2030-01-01T09:00:00Z",
  closed_at: null,
  milestones: [],
};
const APPOINTMENT = {
  id: "a1",
  patient_id: "p1",
  patient_name: "Alex Synthetic",
  professional_id: "u1",
  professional_name: "Sacha Praticien",
  starts_at: "2030-01-15T09:00:00Z",
  ends_at: "2030-01-15T09:45:00Z",
  status: "scheduled",
  note: null,
  cancel_reason: null,
};
const DETAIL = { ...ADMINISTRATIVE, medical_summary: "Résumé fictif." };

function mockApi(record: object, role = "professional") {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.endsWith("/auth/me")) return Response.json({ id: "u1", full_name: "Sacha Praticien", role });
    if (url.endsWith("/v1/patients/p1")) return Response.json(record);
    if (url.includes("/clinical-profile")) return Response.json({ updated_at: null });
    if (url.endsWith("/pathways/patients/p1")) return Response.json([PATHWAY]);
    if (url.includes("/scheduling/")) return Response.json([APPOINTMENT]);
    if (url.includes("concertation")) return Response.json({ items: [], upcoming: [] });
    return Response.json([]);
  });
}

function renderPage(hash = "") {
  setTestUrl(`/pro/patients/p1${hash}`);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <TestRoutes routes={{ "/pro/patients/:patientId": <PatientFilePage /> }} />
    </QueryClientProvider>,
  );
}

describe("PatientFilePage", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-01-10T08:00:00Z"));
    session.start("test-token");
  });
  afterEach(() => {
    session.end();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("counts whole years, the birthday included", () => {
    expect(ageOn("1960-06-15", "2030-06-14")).toBe(69);
    expect(ageOn("1960-06-15", "2030-06-15")).toBe(70);
  });

  it("keeps who the patient is, their coordinator and next appointment above the tabs", async () => {
    mockApi(DETAIL);
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Alex Synthetic" })).toBeInTheDocument();
    expect(
      await screen.findByText("69 ans · né·e le 15 juin 1960 · coordination : Inès Coordination"),
    ).toBeInTheDocument();
    expect(await screen.findByText(/^Prochain rendez-vous : mardi 15 janvier/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Compte rendu (PDF)" })).toBeInTheDocument();
  });

  it("opens on the summary and shows one part at a time", async () => {
    mockApi(DETAIL);
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    renderPage();

    expect(await screen.findByRole("tab", { name: "Synthèse", selected: true })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Profil clinique" })).toBeInTheDocument();
    expect(
      within(screen.getByRole("region", { name: "Informations" })).getByText("Résumé fictif."),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Parcours" }));

    expect(screen.getByRole("heading", { level: 2, name: "Bilan HDJ" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Profil clinique" })).not.toBeInTheDocument();
    expect(window.location.hash).toBe("#parcours");
  });

  it.each([
    ["#messages", "Messages"],
    ["#session-a1", "Rendez-vous et séances"],
    ["#inconnu", "Synthèse"],
  ])("opens a link to %s on its tab", async (hash, tab) => {
    mockApi(DETAIL);
    renderPage(hash);

    expect(await screen.findByRole("tab", { name: tab, selected: true })).toBeInTheDocument();
  });

  it("opens the form for a need only when asked, ready to type in", async () => {
    mockApi(DETAIL);
    renderPage();
    const report = await screen.findByRole("button", { name: "Signaler à Inès Coordination" });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();

    await userEvent.click(report);

    expect(screen.getByRole("textbox", { name: /Signaler un besoin à Inès Coordination/ })).toHaveFocus();
  });

  it("shows only administrative details outside the care team", async () => {
    mockApi(ADMINISTRATIVE);
    renderPage();

    expect(await screen.findByText(/n’a pas encore de coordinatrice/)).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Compte rendu (PDF)" })).not.toBeInTheDocument();
  });
});
