import type { ParseKeys } from "i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Ellipsis, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";

import { useMe, type Role } from "../../api/identity_access";
import { useNotifications } from "../../api/notifications";
import { session } from "../../api/core/session";
import { mobileNavigationFor, NAV_BY_ROLE } from "@/lib/navigation";
import { paths } from "@/lib/paths";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { ScrollRow } from "@/components/ui/scroll-row";
import { Button } from "../forms/Button";
import { spaceFor, spaceName } from "../../lib/space";
import { CordiMark } from "./CordiMark";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { NavLink } from "./NavLink";

function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

const MOBILE_LABELS: Partial<Record<ParseKeys, ParseKeys>> = {
  "nav.patientHome": "shell.mobileHome",
  "nav.receptionBoard": "shell.mobileHome",
  "nav.patientAppointments": "shell.mobileAgenda",
  "nav.proSchedule": "shell.mobileAgenda",
  "nav.planning": "shell.mobileAgenda",
  "nav.patientPathway": "shell.mobilePathway",
  "nav.proPathways": "shell.mobilePathway",
  "nav.proPatients": "shell.mobilePatients",
  "nav.adminFaq": "nav.faq",
  "nav.adminAudit": "shell.mobileAudit",
  "nav.dashboard": "shell.mobileDashboard",
};

/** Every menu link: a quiet row whose current page is a tint, never a button's solid fill. */
const NAV_LINK =
  "flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:font-semibold";

/** The current page per space: the space's tint; coordination's monochrome uses a quiet outlined tint. */
function currentLinkClass(role: Role): string {
  if (role === "coordinator")
    return "aria-[current=page]:bg-muted aria-[current=page]:text-foreground aria-[current=page]:ring-1 aria-[current=page]:ring-border aria-[current=page]:ring-inset";
  return "aria-[current=page]:bg-primary-soft aria-[current=page]:text-primary";
}

/** Reception's menu sits on its navy bar: light text, the current page a lighter navy. */
// Tighter below 2xl, so reception's ten pages still fit on one line of a 1280px screen.
const DESK_LINK =
  "flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2.5 2xl:gap-2.5 2xl:px-3 text-sm font-medium whitespace-nowrap text-sidebar-foreground no-underline transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sidebar-ring aria-[current=page]:bg-sidebar-accent aria-[current=page]:font-semibold aria-[current=page]:text-sidebar-accent-foreground";

/** A tab of the phone's bottom bar: icon above a short label, the current one tinted. */
const MOBILE_TAB =
  "flex h-full min-h-14 min-w-0 flex-1 basis-0 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1 text-center text-xs leading-tight font-medium break-words text-muted-foreground no-underline aria-[current=page]:bg-primary-soft aria-[current=page]:font-semibold aria-[current=page]:text-primary data-[active=true]:bg-primary-soft data-[active=true]:font-semibold data-[active=true]:text-primary [&::-webkit-details-marker]:hidden";

function MobileNavigation({ role, currentPath }: { role: Role; currentPath?: string }) {
  const { t } = useTranslation();
  const { primary, overflow } = mobileNavigationFor(role);
  const moreRef = useRef<HTMLDetailsElement>(null);
  const moreActive = overflow.some((item) => item.to === currentPath);
  const close = () => {
    if (moreRef.current) moreRef.current.open = false;
  };
  useEffect(() => {
    function dismissOutside(event: PointerEvent) {
      const details = moreRef.current;
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false;
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, []);
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-20 flex items-stretch gap-1 border-t border-border bg-card px-2 pt-1 pb-[max(--spacing(1),env(safe-area-inset-bottom))] lg:hidden print:hidden"
      aria-label={t("shell.mainNav")}
    >
      {primary.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          href={to}
          end={NAV_BY_ROLE[role].some((item) => item.to.startsWith(`${to}/`))}
          className={MOBILE_TAB}
          aria-current={currentPath === to ? "page" : false}
          onClick={close}
        >
          <Icon size={22} strokeWidth={1.75} aria-hidden="true" />
          <span>{t(MOBILE_LABELS[label] ?? label)}</span>
        </NavLink>
      ))}
      {overflow.length > 0 && (
        <details
          ref={moreRef}
          className="group flex min-w-0 flex-1 basis-0"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              close();
              moreRef.current?.querySelector("summary")?.focus();
            }
          }}
        >
          <summary
            className={cn(MOBILE_TAB, "group-open:bg-primary-soft group-open:font-semibold group-open:text-primary")}
            data-active={moreActive}
          >
            <Ellipsis size={22} aria-hidden="true" />
            <span>{t("shell.mobileMore")}</span>
          </summary>
          <div className="absolute inset-x-3 bottom-full mb-2 ml-auto max-h-[65dvh] max-w-md overflow-auto rounded-card border border-border-strong bg-card p-2 shadow-floating">
            {overflow.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                href={to}
                end={NAV_BY_ROLE[role].some((item) => item.to.startsWith(`${to}/`))}
                className={cn(NAV_LINK, currentLinkClass(role), "min-h-12 w-full break-words")}
                onClick={close}
              >
                <Icon size={20} aria-hidden="true" />
                {t(label)}
              </NavLink>
            ))}
          </div>
        </details>
      )}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { data: me } = useMe();
  const { data: inbox } = useNotifications(Boolean(me));
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const mainRef = useRef<HTMLElement>(null);
  const isFirstPage = useRef(true);
  const space = me ? spaceFor(me.role) : undefined;
  const currentNav = me
    ? NAV_BY_ROLE[me.role]
        .filter((item) => pathname === item.to || pathname.startsWith(`${item.to}/`))
        .sort((a, b) => b.to.length - a.to.length)[0]
    : undefined;

  // After navigating, start the new page at the top, and move focus to it so keyboard and
  // screen-reader users start there too. preventScroll: focusing must not scroll the page down
  // past the header.
  useEffect(() => {
    if (isFirstPage.current) {
      isFirstPage.current = false;
      return;
    }
    if (window.location.hash) return;
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  function signOut() {
    session.end();
    queryClient.clear();
    router.push(paths.login);
  }

  const role = me?.role;
  // A token without an account yet: still loading, or /auth/me failed for a reason other than an
  // expired session (a 401 already sends the person to the login page). The session stays; the
  // header never offers to sign in, so a server failure never looks like being signed out.
  const hasSession = me !== undefined || session.getToken() !== null;
  const signOutButton = (
    <Button
      variant="quiet"
      className="min-w-11 px-2 text-sm font-medium text-muted-foreground hover:text-foreground md:px-3"
      onClick={signOut}
    >
      <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only md:not-sr-only">{t("shell.signOut")}</span>
    </Button>
  );
  // Reception works under a navy top bar; every other space has a left sidebar.
  const isDesk = role === "secretary";

  return (
    <div
      className="flex min-h-dvh flex-col bg-background font-sans text-base leading-normal text-foreground antialiased max-lg:**:scroll-mb-24"
      data-space={space?.key}
      data-role={role}
    >
      <a
        className="absolute top-4 left-4 z-30 inline-flex min-h-11 -translate-y-32 items-center rounded-lg bg-card px-4 text-foreground shadow-floating focus:translate-y-0 print:hidden"
        href="#contenu"
      >
        {t("shell.skipToContent")}
      </a>
      <header
        className={cn(
          "sticky top-0 z-10 border-b border-border print:hidden",
          hasSession ? "bg-card" : "bg-background/90 backdrop-blur-md backdrop-saturate-150",
          isDesk && "lg:static lg:border-b-0",
        )}
      >
        <div
          className={cn(
            "flex min-h-16 items-center gap-2 px-4 py-2 md:gap-4 md:px-6 md:py-3",
            hasSession ? "md:min-h-17" : "md:min-h-18",
          )}
        >
          <Link
            href={paths.home}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-foreground no-underline md:gap-3",
              me && !isDesk && "lg:min-w-48",
            )}
            aria-label={me ? t("shell.homeOf", { space: spaceName(me.role) }) : t("shell.brand")}
          >
            <CordiMark className="size-7.5 md:size-8.5" />
            <span className="text-xl font-bold tracking-tight" aria-hidden="true">
              Cordi<span className="text-primary">{space?.suffix}</span>
            </span>
            {me?.role === "admin" && (
              <span
                className="ml-1 hidden rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary md:inline"
                aria-hidden="true"
              >
                {t("shell.administration")}
              </span>
            )}
          </Link>
          {me && !isDesk && (
            <span className="hidden min-w-0 items-center gap-3 text-sm text-muted-foreground lg:flex">
              <span className="hidden xl:inline">{t("shell.brand")}</span>
              <span className="hidden text-border-strong xl:inline" aria-hidden="true">
                /
              </span>
              <strong className="truncate font-medium text-foreground">
                {currentNav
                  ? t(currentNav.label)
                  : pathname === paths.notifications
                    ? t("shell.notifications")
                    : spaceName(me.role)}
              </strong>
            </span>
          )}
          <div className="ml-auto flex shrink-0 items-center gap-1 md:gap-3">
            <LanguageSwitcher />
            {me ? (
              <>
                <NavLink
                  href={paths.notifications}
                  className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-foreground"
                  title={t("shell.notifications")}
                >
                  <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span className="sr-only">{t("shell.notifications")}</span>
                  {inbox && inbox.unread > 0 && (
                    <Badge variant="default" className="absolute top-0 right-0 h-4 min-w-4 px-1 ring-2 ring-card">
                      <span aria-hidden="true">{inbox.unread}</span>
                      <span className="sr-only">{t("shell.unreadCount", { count: inbox.unread })}</span>
                    </Badge>
                  )}
                </NavLink>
                <span className="hidden items-center gap-2 text-sm font-medium text-foreground md:inline-flex">
                  <Avatar className="size-8.5" aria-hidden="true">
                    <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary">
                      {initials(me.full_name)}
                    </AvatarFallback>
                  </Avatar>
                  <span>{me.full_name}</span>
                </span>
                {signOutButton}
              </>
            ) : hasSession ? (
              signOutButton
            ) : (
              pathname !== paths.login && (
                <Link href={paths.login} className={cn(buttonVariants({ variant: "outline" }))}>
                  {t("shell.signIn")}
                </Link>
              )
            )}
          </div>
        </div>
      </header>
      <div className={cn("flex flex-1 flex-col", me && !isDesk && "lg:flex-row lg:items-start")}>
        {me &&
          (isDesk ? (
            <nav className="sticky top-0 z-9 hidden bg-sidebar lg:block print:hidden" aria-label={t("shell.mainNav")}>
              <ScrollRow
                follow={pathname}
                className="mx-auto flex max-w-330 items-center gap-0.5 px-6 py-2 2xl:gap-1 2xl:px-8"
              >
                {NAV_BY_ROLE[me.role].map(({ to, label, icon: Icon }, _, items) => (
                  <NavLink
                    key={to}
                    href={to}
                    className={DESK_LINK}
                    end={items.some((other) => other.to.startsWith(`${to}/`))}
                  >
                    <Icon className="shrink-0" size={17} strokeWidth={1.75} aria-hidden="true" />
                    {t(label)}
                  </NavLink>
                ))}
              </ScrollRow>
            </nav>
          ) : (
            // The column paints the sidebar's background down the whole page; the menu inside stays in view.
            <div className="hidden shrink-0 self-stretch border-r border-border bg-card lg:block print:hidden">
              <nav
                className="flex flex-col gap-1 px-3 py-6 lg:sticky lg:top-17.25 lg:h-[calc(100dvh-(--spacing(17.25)))] lg:w-54 lg:overflow-auto"
                aria-label={t("shell.mainNav")}
              >
                <span className="px-4 pb-3 text-xs font-medium text-muted-foreground">{t("shell.workspace")}</span>
                {NAV_BY_ROLE[me.role].map(({ to, label, icon: Icon }, _, items) => (
                  <NavLink
                    key={to}
                    href={to}
                    className={cn(NAV_LINK, currentLinkClass(me.role), "min-h-12 w-full")}
                    // A section's first item must not also light up on a sibling item's deeper page.
                    end={items.some((other) => other.to.startsWith(`${to}/`))}
                  >
                    <Icon className="shrink-0" size={17} strokeWidth={1.75} aria-hidden="true" />
                    {t(label)}
                  </NavLink>
                ))}
              </nav>
            </div>
          ))}
        <main
          id="contenu"
          ref={mainRef}
          tabIndex={-1}
          className={cn(
            // A working surface such as the shared planning marks itself data-layout="full" to take the whole width.
            "mx-auto w-full min-w-0 flex-1 focus:outline-none has-data-[layout=full]:max-w-none print:max-w-none print:p-0",
            me
              ? "max-w-330 px-4 pt-5 pb-[calc(--spacing(24)+env(safe-area-inset-bottom))] md:px-6 md:pt-6 lg:px-8 lg:pt-8 lg:pb-12 xl:px-11 xl:pt-11"
              : "max-w-7xl px-6 pt-8 pb-12",
          )}
        >
          {children}
        </main>
      </div>
      {me && <MobileNavigation key={pathname} role={me.role} currentPath={currentNav?.to} />}
    </div>
  );
}
