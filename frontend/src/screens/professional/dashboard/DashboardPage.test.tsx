import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { session } from "../../../api/core/session";
import { DashboardPage } from "./DashboardPage";

const MASKED_MONTH = { patients: null, appointments: null, no_show_rate: null };

const PATHWAY_INDICATORS = {
  since: "2029-03-02",
  pathways: { open: 16, closed: 12, closed_patients: 12, closed_with_final_rate: 83.3 },
  intake_to_review: { patients: 9, median_days: 91 },
  review_to_final: { patients: null, median_days: null },
  quality_of_life: { patients: 7, intake_average: 1.4, latest_average: 2.6, improved_rate: 71.4 },
  attendance_since: "2029-08-01",
  attendance_by_month: [
    { period: "2029-08", ...MASKED_MONTH },
    { period: "2029-09", ...MASKED_MONTH },
    { period: "2029-10", ...MASKED_MONTH },
    { period: "2029-11", ...MASKED_MONTH },
    { period: "2029-12", patients: 11, appointments: 30, no_show_rate: 6.7 },
    { period: "2030-01", ...MASKED_MONTH },
  ],
  attendance_by_discipline: [{ discipline: "Sophrologie", patients: 8, appointments: 20, no_show_rate: 15 }],
  hidden_disciplines: 2,
};

const DASHBOARD = {
  generated_at: "2030-01-10T09:00:00Z",
  min_group_size: 5,
  active_pathways: 16,
  attendance: { since: "2029-12-10", done: 40, no_show: 4, no_show_rate: 9.1 },
  quality_of_life: [],
  satisfaction: { respondents: null, average: null, by_question: [] },
  self_assessment: { pathways: null, by_dimension: [{ dimension: "physical", average_change: 1.2 }] },
  session_satisfaction: { patients: 6, ratings: 7, average: 85.7 },
  pathway_indicators: PATHWAY_INDICATORS,
};

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DashboardPage />
    </QueryClientProvider>,
  );
}

describe("DashboardPage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("shows the figures the API returns", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(DASHBOARD));
    renderPage();

    expect(await screen.findByText("85,7")).toBeInTheDocument();
    expect(screen.getByText("Parcours actifs (Institut)")).toBeInTheDocument();
  });

  it("shows each figure once: active pathways and the no-show rate are not repeated", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(DASHBOARD));
    renderPage();
    await screen.findByText("85,7");

    expect(screen.getAllByText("16")).toHaveLength(1);
    expect(screen.getAllByText("Parcours actifs (Institut)")).toHaveLength(1);
    expect(screen.queryByText("9,1")).not.toBeInTheDocument();
  });

  describe("for the administration", () => {
    afterEach(() => session.end());

    function mockAsAdmin(data: object = DASHBOARD) {
      session.start("test-token");
      vi.spyOn(globalThis, "fetch").mockImplementation(async (input) =>
        (input as Request).url.endsWith("/auth/me")
          ? Response.json({ id: "a1", email: "a@example.com", full_name: "Alex Admin", role: "admin" })
          : Response.json(data),
      );
    }

    it("reads the same figures as a table: indicator, value, period and base", async () => {
      mockAsAdmin();
      renderPage();

      const table = await screen.findByRole("table");
      const head = within(table).getAllByRole("rowgroup")[0];
      expect(
        within(head)
          .getAllByRole("columnheader")
          .map((h) => h.textContent),
      ).toEqual(["Indicateur", "Valeur", "Période", "Base"]);
      const noShow = within(table).getByRole("row", { name: /^Taux d’absence 9,1/ });
      expect(noShow).toHaveTextContent("Depuis le 10 décembre 2029");
      expect(noShow).toHaveTextContent("4 absences sur 44 rendez-vous");
      const session = within(table).getByRole("row", { name: /^Satisfaction après les séances/ });
      expect(session).toHaveTextContent("85,7 / 100");
      expect(session).toHaveTextContent("7 évaluations, 6 patients");
      expect(screen.queryByRole("list", { name: "Absences par mois" })).not.toBeInTheDocument();
    });

    it("keeps withheld figures hidden, with the reason in the base column", async () => {
      mockAsAdmin();
      renderPage();

      const table = await screen.findByRole("table");
      const satisfaction = within(table).getByRole("row", { name: /^Satisfaction en fin de parcours/ });
      expect(satisfaction).toHaveTextContent("Masqué");
      expect(satisfaction).toHaveTextContent("Moins de 5 patients");
      expect(satisfaction).toHaveAttribute("data-masked", "true");
      expect(table).toHaveTextContent("2 disciplines masquées : moins de 5 patients chacune.");
    });
  });

  it("presents a withheld figure as hidden with its reason, never as a number", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(DASHBOARD));
    renderPage();
    await screen.findByText("85,7");

    const satisfaction = screen.getByText("Satisfaction").closest("div");
    expect(satisfaction).toHaveTextContent("Masqué");
    expect(satisfaction).toHaveTextContent("Moins de 5 patients");
    expect(screen.getAllByText("Masqué").length).toBeGreaterThanOrEqual(2);
  });

  it("shows the pathway indicators with their period and how many patients", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(DASHBOARD));
    renderPage();

    const section = (await screen.findByRole("heading", { name: "Parcours" })).closest("section")!;
    expect(section).toHaveTextContent("Tous les parcours enregistrés depuis le 2 mars 2029.");
    expect(within(section).getByText("83,3")).toBeInTheDocument();
    expect(section).toHaveTextContent("Sur 12 patients");

    const delays = within(section).getByRole("list", { name: "Délais entre bilans" });
    expect(delays).toHaveTextContent("91jours");
    expect(delays).toHaveTextContent("9 patients");
    expect(delays).toHaveTextContent("Masqué");

    expect(section).toHaveTextContent("71,4%");
    expect(section).toHaveTextContent("7 patients");

    const months = within(section).getByRole("list", { name: "Absences par mois" });
    expect(within(months).getAllByRole("listitem")).toHaveLength(6);
    expect(months).toHaveTextContent("6,7 %");
    expect(within(months).getAllByText("Masqué")).toHaveLength(5);
    expect(section).toHaveTextContent("depuis le 1 août 2029");

    expect(within(section).getByText("Sophrologie")).toBeInTheDocument();
    expect(section).toHaveTextContent("20 rendez-vous, 8 patients");
    expect(section).toHaveTextContent("2 disciplines masquées : moins de 5 patients chacune.");
  });

  it("hides the self-assessed quality of life when too few patients have it", async () => {
    const masked = {
      ...DASHBOARD,
      pathway_indicators: {
        ...PATHWAY_INDICATORS,
        quality_of_life: { patients: null, intake_average: null, latest_average: null, improved_rate: null },
      },
    };
    vi.spyOn(globalThis, "fetch").mockImplementation(async () => Response.json(masked));
    renderPage();

    const panel = (await screen.findByRole("heading", { name: "Auto-évaluation (cinq dimensions, 0 à 4)" })).closest(
      "section",
    )!;
    expect(panel).toHaveTextContent("Masqué");
    expect(panel).toHaveTextContent("Moins de 5 patients");
    expect(panel).not.toHaveTextContent("Bilan initial");
  });
});
