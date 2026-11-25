import type { ReactNode } from "react";
import type { CurrentUser } from "@/modules/auth/types";
import { Brand } from "./brand";
import { NavLinks } from "./nav-links";
import { NotificationBell } from "./notification-bell";
import { UserBlock } from "./user-menu";

/** Mobile-first shell for the patient space: bottom tab bar on small screens. */
export function PatientShell({ user, children }: { user: CurrentUser; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-card border-b">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-4 py-2.5">
          <Brand href="/patient" subtitle="Mon espace" />
          <nav aria-label="Navigation principale" className="hidden md:block">
            <NavLinks area="patient" variant="topbar" />
          </nav>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <UserBlock user={user} compact />
          </div>
        </div>
      </header>

      <main id="contenu" className="mx-auto w-full max-w-3xl flex-1 px-4 pt-6 pb-24 md:pb-10">
        {children}
      </main>

      <nav
        aria-label="Navigation principale"
        className="bg-card fixed inset-x-0 bottom-0 z-40 border-t pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <NavLinks area="patient" variant="tabbar" />
      </nav>
    </div>
  );
}
