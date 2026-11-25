"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { Area } from "@/modules/auth/roles";
import { NAV, isActive } from "./nav-config";

type Variant = "sidebar" | "topbar" | "tabbar";

const STYLES: Record<Variant, { list: string; link: string; active: string; icon: string }> = {
  sidebar: {
    list: "flex flex-col gap-1",
    link: "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
    active: "bg-sidebar-accent text-sidebar-accent-foreground",
    icon: "size-4",
  },
  topbar: {
    list: "flex items-center gap-1",
    link: "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
    active: "bg-secondary text-secondary-foreground",
    icon: "size-4",
  },
  tabbar: {
    list: "grid auto-cols-fr grid-flow-col",
    link: "flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[0.7rem] font-medium text-muted-foreground",
    active: "text-primary",
    icon: "size-5",
  },
};

export function NavLinks({
  area,
  variant,
  onNavigate,
}: {
  area: Area;
  variant: Variant;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const style = STYLES[variant];

  return (
    <ul className={style.list}>
      {NAV[area]
        .filter((item) => variant !== "tabbar" || item.tabbar !== false)
        .map((item) => {
          const active = isActive(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(style.link, active && style.active)}
              >
                <Icon className={style.icon} aria-hidden />
                <span>{variant === "tabbar" ? (item.short ?? item.label) : item.label}</span>
              </Link>
            </li>
          );
        })}
    </ul>
  );
}
