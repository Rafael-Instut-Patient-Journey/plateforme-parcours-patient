import { useSyncExternalStore } from "react";

/** The tabs of a patient's file, in order. Each one's name is also its place in the address. */
export const FILE_PARTS = ["synthese", "parcours", "rendez-vous", "messages"] as const;
export type FilePart = (typeof FILE_PARTS)[number];

/** Which tab an address's fragment opens: a tab's own name, or the tab holding the session it names. */
export function partFromHash(hash: string): FilePart {
  const name = hash.slice(1);
  if (name.startsWith("session-")) return "rendez-vous";
  return FILE_PARTS.find((part) => part === name) ?? "synthese";
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** The open tab, kept in the address so a link, a reload or a notification leads straight to it. */
export function useFilePart(): [FilePart, (part: FilePart) => void] {
  const part = useSyncExternalStore(
    subscribe,
    () => partFromHash(window.location.hash),
    () => "synthese" as const,
  );
  function open(next: FilePart) {
    const { pathname, search } = window.location;
    history.replaceState(history.state, "", next === "synthese" ? pathname + search : `#${next}`);
    // Replacing the address is silent; say so, as following a link to the fragment would.
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  return [part, open];
}
