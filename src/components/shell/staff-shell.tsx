import type { ReactNode } from "react";
import type { CurrentUser } from "@/modules/auth/types";
import { ROLE_HOME, type Area } from "@/modules/auth/roles";
import { Brand } from "./brand";
import { MobileNav } from "./mobile-nav";
import { AREA_LABELS } from "./nav-config";
import { NavLinks } from "./nav-links";
import { NotificationBell } from "./notification-bell";
import { UserBlock } from "./user-menu";

/** Desktop-first shell for the doctor and secretariat spaces. */
export function StaffShell({
  area,
  user,
  children,
}: {
  area: Area;
  user: CurrentUser;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-1">
      <aside className="bg-sidebar sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r lg:flex print:hidden!">
        <div className="flex items-center justify-between gap-2 border-b px-4 py-4">
          <Brand href={ROLE_HOME[user.role]} subtitle={AREA_LABELS[area]} />
          <NotificationBell />
        </div>
        <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto p-3">
          <NavLinks area={area} variant="sidebar" />
        </nav>
        <div className="border-t p-3">
          <UserBlock user={user} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="bg-card flex items-center justify-between gap-3 border-b px-4 py-2 lg:hidden print:hidden!">
          <div className="flex items-center gap-2">
            <MobileNav area={area} />
            <Brand href={ROLE_HOME[user.role]} subtitle={AREA_LABELS[area]} />
          </div>
          <div className="flex items-center gap-1">
            <NotificationBell />
            <UserBlock user={user} compact />
          </div>
        </header>
        <main id="contenu" className="flex-1 px-4 py-6 lg:px-8 print:p-0!">
          {children}
        </main>
      </div>
    </div>
  );
}
