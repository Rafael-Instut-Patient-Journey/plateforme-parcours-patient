import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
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
const DETAIL = { ...ADMINISTRATIVE, medical_summary: "Résumé fictif." };

function mockApi(record: object, role = "professional") {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = (input as Request).url;
    if (url.endsWith("/auth/me")) return Response.json({ id: "u1", full_name: "Sacha Praticien", role });
    if (url.endsWith("/patients/p1")) return Response.json(record);
    if (url.includes("/clinical-profile")) return Response.json({ updated_at: null });
    return Response.json([]);
  });
}

function renderPage() {
  setTestUrl("/pro/patients/p1");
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

  it("puts who the patient is in the header and links to each part of the file", async () => {
    mockApi(DETAIL);
    renderPage();

    expect(await screen.findByRole("heading", { level: 1, name: "Alex Synthetic" })).toBeInTheDocument();
    expect(screen.getByText("69 ans · né·e le 15 juin 1960")).toBeInTheDocument();
    const jump = screen.getByRole("navigation", { name: "Dans ce dossier" });
    expect(within(jump).getByRole("link", { name: "Bilan HDJ" })).toHaveAttribute("href", "#assessment-title");
    expect(
      within(screen.getByRole("region", { name: "Informations" })).getByText("Résumé fictif."),
    ).toBeInTheDocument();
  });

  it("brings a section below the top bar and moves focus to its heading", async () => {
    mockApi(DETAIL);
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    renderPage();
    const jump = await screen.findByRole("navigation", { name: "Dans ce dossier" });

    fireEvent.click(within(jump).getByRole("link", { name: "Messages" }));

    expect(scroll).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading", { level: 2, name: "Messages" })).toHaveFocus();
  });

  it("shows only administrative details outside the care team", async () => {
    mockApi(ADMINISTRATIVE);
    renderPage();

    expect(await screen.findByText(/n’a pas encore de coordinatrice/)).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Dans ce dossier" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Compte rendu (PDF)" })).not.toBeInTheDocument();
  });
});
