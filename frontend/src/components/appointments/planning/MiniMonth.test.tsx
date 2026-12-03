import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { MiniMonth } from "./MiniMonth";
import { nextDay } from "./roving";

function renderMonth(onPick = vi.fn()) {
  render(
    <>
      <button type="button">Before</button>
      <MiniMonth anchor="2030-01-15" onPick={onPick} busy={new Set()} />
      <button type="button">After</button>
    </>,
  );
  return onPick;
}

describe("MiniMonth", () => {
  it("is a single tab stop, on the chosen day", async () => {
    renderMonth();
    const grid = screen.getByRole("grid");

    expect(grid.querySelectorAll('button[tabindex="0"]')).toHaveLength(1);
    screen.getByRole("button", { name: "Before" }).focus();
    await userEvent.tab(); // previous month
    await userEvent.tab(); // next month
    await userEvent.tab();
    expect(screen.getByRole("button", { name: /mardi 15 janvier/ })).toHaveFocus();
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
  });

  it("moves by day and week with the arrows, and chooses with Enter", async () => {
    const onPick = renderMonth();
    screen.getByRole("button", { name: /mardi 15 janvier/ }).focus();

    await userEvent.keyboard("{ArrowRight}{ArrowDown}");
    expect(screen.getByRole("button", { name: /mercredi 23 janvier/ })).toHaveFocus();
    await userEvent.keyboard("{Enter}");

    expect(onPick).toHaveBeenCalledWith("2030-01-23");
  });

  it("changes month with Page Down, following the focus", async () => {
    renderMonth();
    screen.getByRole("button", { name: /mardi 15 janvier/ }).focus();

    await userEvent.keyboard("{PageDown}");

    expect(screen.getByRole("button", { name: /vendredi 15 février/ })).toHaveFocus();
    expect(screen.getByText(/février 2030/)).toBeInTheDocument();
  });
});

describe("nextDay", () => {
  it("follows the date-picker keys", () => {
    expect(nextDay("2030-01-15", "ArrowLeft")).toBe("2030-01-14");
    expect(nextDay("2030-01-15", "ArrowUp")).toBe("2030-01-08");
    expect(nextDay("2030-01-15", "Home")).toBe("2030-01-14");
    expect(nextDay("2030-01-15", "End")).toBe("2030-01-20");
    expect(nextDay("2030-01-31", "PageDown")).toBe("2030-02-28");
    expect(nextDay("2030-01-15", "PageUp", true)).toBe("2029-01-15");
    expect(nextDay("2030-01-15", "a")).toBeNull();
  });
});
