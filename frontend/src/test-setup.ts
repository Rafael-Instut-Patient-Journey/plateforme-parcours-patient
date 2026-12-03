import "@testing-library/jest-dom/vitest";

import { cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";

import { i18n } from "./i18n";
import { setTestUrl } from "./test/router";

// Next.js navigation needs the framework's router; tests use the in-memory one in test/router.tsx.
vi.mock("next/navigation", async () => (await import("./test/router")).navigationMock);
vi.mock("next/link", async () => ({ default: (await import("./test/router")).TestLink }));

// jsdom has no ResizeObserver; Radix components (choice chips, tooltips) ask for one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// jsdom has no matchMedia: tests render the phone layout (no query matches).
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  }) as MediaQueryList;

// Tests read the French texts, whatever language the machine running them uses.
void i18n.changeLanguage("fr");

// Unmount what each test rendered and go back to "/", so tests never see each other's pages.
afterEach(() => {
  cleanup();
  setTestUrl("/");
});
