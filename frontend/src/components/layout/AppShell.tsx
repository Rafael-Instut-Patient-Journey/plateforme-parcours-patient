import type { ParseKeys } from "i18next";
import { useQueryClient } from "@tanstack/react-query";
import { Bell, Ellipsis, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useMe, type Role } from "../../api/identity_access";
import { useNotifications } from "../../api/notifications";
import { session } from "../../api/core/session";
import { mobileNavigationFor, NAV_BY_ROLE } from "@/lib/navigation";
import { paths } from "@/lib/paths";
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
    <nav className="rf-mobile-nav" aria-label={t("shell.mainNav")}>
      {primary.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          href={to}
          end={NAV_BY_ROLE[role].some((item) => item.to.startsWith(`${to}/`))}
          className="rf-mobile-tab"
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
          className="rf-mobile-more"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              close();
              moreRef.current?.querySelector("summary")?.focus();
            }
          }}
        >
          <summary className="rf-mobile-tab" data-active={moreActive}>
            <Ellipsis size={22} aria-hidden="true" />
            <span>{t("shell.mobileMore")}</span>
          </summary>
          <div className="rf-mobile-more__panel">
            {overflow.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                href={to}
                end={NAV_BY_ROLE[role].some((item) => item.to.startsWith(`${to}/`))}
                className="rf-navlink"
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

  return (
    <div className="rf-root rf-shell" data-space={space?.key} data-role={me?.role}>
      <a className="rf-skip-link" href="#contenu">
        {t("shell.skipToContent")}
      </a>
      <header className="rf-shell__header">
        <div className="rf-shell__bar">
          <Link
            href={paths.home}
            className="rf-shell__brand"
            aria-label={me ? t("shell.homeOf", { space: spaceName(me.role) }) : t("shell.brand")}
          >
            <CordiMark />
            <span className="rf-wordmark" aria-hidden="true">
              Cordi<span className="rf-wordmark__suffix">{space?.suffix}</span>
            </span>
            {me?.role === "admin" && (
              <span className="rf-space-label" aria-hidden="true">
                {t("shell.administration")}
              </span>
            )}
          </Link>
          {me && (
            <span className="rf-shell__context">
              <span>{t("shell.brand")}</span>
              <span className="rf-shell__context-divider" aria-hidden="true">
                /
              </span>
              <strong>
                {currentNav
                  ? t(currentNav.label)
                  : pathname === paths.notifications
                    ? t("shell.notifications")
                    : spaceName(me.role)}
              </strong>
            </span>
          )}
          <div className="rf-shell__account">
            <LanguageSwitcher />
            {me ? (
              <>
                <NavLink href={paths.notifications} className="rf-iconlink" title={t("shell.notifications")}>
                  <Bell size={20} strokeWidth={1.75} aria-hidden="true" />
                  <span className="rf-visually-hidden">{t("shell.notifications")}</span>
                  {inbox && inbox.unread > 0 && (
                    <span className="rf-count">
                      <span aria-hidden="true">{inbox.unread}</span>
                      <span className="rf-visually-hidden">{t("shell.unreadCount", { count: inbox.unread })}</span>
                    </span>
                  )}
                </NavLink>
                <span className="rf-shell__user">
                  <span className="rf-avatar" aria-hidden="true">
                    {initials(me.full_name)}
                  </span>
                  <span className="rf-shell__username">{me.full_name}</span>
                </span>
                <button type="button" className="rf-btn rf-btn--quiet rf-btn--compact" onClick={signOut}>
                  <LogOut size={18} strokeWidth={1.75} aria-hidden="true" />
                  <span>{t("shell.signOut")}</span>
                </button>
              </>
            ) : (
              pathname !== paths.login && (
                <Link href={paths.login} className="rf-btn rf-btn--secondary">
                  {t("shell.signIn")}
                </Link>
              )
            )}
          </div>
        </div>
      </header>
      {me && (
        <nav className="rf-nav" aria-label={t("shell.mainNav")}>
          <span className="rf-nav__heading">{t("shell.workspace")}</span>
          {NAV_BY_ROLE[me.role].map(({ to, label, icon: Icon }, _, items) => (
            <NavLink
              key={to}
              href={to}
              className="rf-navlink"
              // A section's first item must not also light up on a sibling item's deeper page.
              end={items.some((other) => other.to.startsWith(`${to}/`))}
            >
              <Icon className="rf-navlink__icon" size={17} strokeWidth={1.75} aria-hidden="true" />
              {t(label)}
            </NavLink>
          ))}
        </nav>
      )}
      <main id="contenu" ref={mainRef} tabIndex={-1} className="rf-shell__main">
        {children}
      </main>
      {me && <MobileNavigation key={pathname} role={me.role} currentPath={currentNav?.to} />}
    </div>
  );
}
