import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { NotFoundPage } from "./NotFoundPage";

describe("NotFoundPage", () => {
  it("names the problem and links back to the start page", () => {
    render(<NotFoundPage />);

    expect(screen.getByRole("heading", { level: 1, name: "Page introuvable" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Retour à ma page de départ" })).toHaveAttribute("href", "/");
    expect(document.title).toBe("Page introuvable · Cordi");
  });
});
