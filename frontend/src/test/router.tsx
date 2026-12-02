// A stand-in for Next.js navigation in unit tests (next/navigation and next/link are mocked with
// it in test-setup.ts): an address in memory that links and router calls change, and a tiny route
// table so a test can check which page a click or a redirect leads to.
import { createContext, useContext, useSyncExternalStore, type AnchorHTMLAttributes, type ReactNode } from "react";

let current = "/";
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Go to `url`, as a click on a link would. */
export function setTestUrl(url: string): void {
  current = url;
  window.history.replaceState(null, "", url);
  listeners.forEach((listener) => listener());
}

function useUrl(): URL {
  return new URL(
    useSyncExternalStore(subscribe, () => current),
    "http://localhost",
  );
}

const router = {
  push: setTestUrl,
  replace: setTestUrl,
  back() {},
  forward() {},
  refresh() {},
  prefetch() {},
};

const ParamsContext = createContext<Record<string, string>>({});

export const navigationMock = {
  useRouter: () => router,
  usePathname: () => useUrl().pathname,
  useSearchParams: () => useUrl().searchParams,
  useParams: () => useContext(ParamsContext),
};

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  replace?: boolean;
  prefetch?: boolean | null;
  scroll?: boolean;
};

export function TestLink({ href, onClick, ...props }: LinkProps) {
  // Next.js-only props, which a plain <a> doesn't take.
  const rest = { ...props };
  delete rest.replace;
  delete rest.prefetch;
  delete rest.scroll;
  return (
    <a
      href={href}
      {...rest}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        setTestUrl(href);
      }}
    />
  );
}

function match(pattern: string, pathname: string): Record<string, string> | null {
  const want = pattern.split("/");
  const got = pathname.split("/");
  if (want.length !== got.length) return null;
  const params: Record<string, string> = {};
  for (const [index, part] of want.entries()) {
    if (part.startsWith(":")) params[part.slice(1)] = decodeURIComponent(got[index]);
    else if (part !== got[index]) return null;
  }
  return params;
}

/** Renders the element whose pattern (e.g. "/pro/patients/:patientId") matches the address. */
export function TestRoutes({ routes }: { routes: Record<string, ReactNode> }) {
  const { pathname } = useUrl();
  for (const [pattern, element] of Object.entries(routes)) {
    const params = match(pattern, pathname);
    if (params) return <ParamsContext.Provider value={params}>{element}</ParamsContext.Provider>;
  }
  return null;
}
