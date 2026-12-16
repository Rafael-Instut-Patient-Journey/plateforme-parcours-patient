import { LogOut } from "lucide-react"
import { signOut } from "@/app/connexion/actions"
import { getT } from "@/lib/i18n/server"
import { initials } from "@/lib/format"
import { getUnreadCount } from "@/lib/server/data"
import type { Profile } from "@/lib/types"
import { Brand } from "./brand"
import { LangSwitch } from "./lang-switch"
import { navFor, spaceFor } from "./nav-config"
import { BottomNav, SidebarNav } from "./nav-links"
import { AccountMenu } from "./account-menu"

/**
 * Coque commune aux quatre espaces. Bureau : navigation latérale libellée.
 * Mobile : barre du haut (marque, langue, compte) et une rangée de navigation
 * en bas, cinq entrées au plus ; les autres sont dans le menu du compte. La couleur vient de data-space / data-role.
 */
export async function AppShell({
  profile,
  width = "wide",
  children,
}: {
  profile: Profile
  width?: "narrow" | "wide"
  children: React.ReactNode
}) {
  const { t } = await getT()
  const space = spaceFor(profile.role)
  const items = navFor(profile.role, t, await getUnreadCount(profile))
  const spaceLabel = t.spaces[space]
  const showDemo = process.env.DEMO_MODE !== "off"

  return (
    <div
      data-space={space === "admin" ? undefined : space}
      data-role={space === "admin" ? "admin" : undefined}
      className="min-h-dvh bg-background text-foreground"
    >
      <a href="#contenu" className="skip-link">
        {t.common.skip}
      </a>

      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-sidebar-border bg-sidebar px-3 pt-5 pb-4 lg:flex"
        data-print="hide"
      >
        <Brand space={spaceLabel} className="px-2" />
        <nav aria-label={spaceLabel} className="mt-8">
          <SidebarNav items={items} />
        </nav>
        <div className="mt-auto flex flex-col gap-1 border-t border-sidebar-border pt-4">
          <div className="flex items-center gap-3 px-2 pb-2">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold"
            >
              {initials(profile.full_name)}
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-sm font-semibold">{profile.full_name}</div>
              <div className="truncate text-xs text-muted-foreground">{t.roles[profile.role]}</div>
            </div>
          </div>
          <LangSwitch className="justify-start" />
          <form action={signOut}>
            <button
              type="submit"
              className="inline-flex h-11 w-full items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <LogOut className="size-4" aria-hidden="true" />
              {t.common.signOut}
            </button>
          </form>
        </div>
      </aside>

      <header
        className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-background/95 px-4 backdrop-blur lg:hidden"
        data-print="hide"
      >
        <Brand space={spaceLabel} />
        <div className="flex items-center gap-1">
          <LangSwitch compact />
          <AccountMenu
            name={profile.full_name}
            role={t.roles[profile.role]}
            signOutLabel={t.common.signOut}
            items={items.filter((item) => item.secondary)}
          />
        </div>
      </header>

      <div className="lg:pl-64">
        {showDemo ? (
          <p className="border-b border-border bg-muted/60 px-4 py-2 text-center text-xs text-muted-foreground lg:px-10">
            {t.common.demo}
          </p>
        ) : null}
        <main
          id="contenu"
          tabIndex={-1}
          className={
            width === "narrow"
              ? "mx-auto w-full max-w-3xl px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-10 lg:pt-10 lg:pb-16"
              : "mx-auto w-full max-w-[1200px] px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-10 lg:pt-10 lg:pb-16"
          }
        >
          {children}
        </main>
      </div>

      <nav
        aria-label={spaceLabel}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        data-print="hide"
      >
        <BottomNav items={items} />
      </nav>
    </div>
  )
}
