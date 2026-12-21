import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ScrollRow } from "./scroll-row";

/** jsdom lays nothing out: give the row a width, and its content another. */
function layout(shown: number, content: number) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(shown);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(content);
}

describe("ScrollRow", () => {
  afterEach(() => vi.restoreAllMocks());

  it("fades the side with more to see, and stops at the end", () => {
    layout(300, 500);
    render(<ScrollRow data-testid="row">Contenu</ScrollRow>);
    const row = screen.getByTestId("row");
    expect(row).toHaveAttribute("data-after");
    expect(row).not.toHaveAttribute("data-before");

    row.scrollLeft = 200;
    fireEvent.scroll(row);

    expect(row).not.toHaveAttribute("data-after");
    expect(row).toHaveAttribute("data-before");
  });

  it("can be scrolled from the keyboard only when something is out of view", () => {
    layout(300, 300);
    const { unmount } = render(<ScrollRow keyboard data-testid="row" />);
    expect(screen.getByTestId("row")).not.toHaveAttribute("tabindex");
    unmount();

    layout(300, 500);
    render(<ScrollRow keyboard data-testid="row" />);

    expect(screen.getByTestId("row")).toHaveAttribute("tabindex", "0");
  });
});
