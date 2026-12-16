"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BellRing,
  BookOpen,
  CalendarDays,
  ChartColumn,
  CircleHelp,
  ClipboardList,
  FileSignature,
  HeartHandshake,
  House,
  LayoutList,
  MessagesSquare,
  MessageSquareText,
  PhoneCall,
  ScrollText,
  SlidersHorizontal,
  UserRoundPlus,
  Users,
  type LucideIcon,
} from "lucide-react"
import { cn } from "cn"
import { useT } from "@/lib/i18n/client"
import type { IconName, NavItem } from "./nav-config"

export const NAV_ICONS: Record<IconName, LucideIcon> = {
  home: House,
  questionnaires: ClipboardList,
  cares: HeartHandshake,
  charter: FileSignature,
  help: CircleHelp,
  today: LayoutList,
  patients: Users,
  alerts: BellRing,
  calls: PhoneCall,
  indicators: ChartColumn,
  faq: MessageSquareText,
  catalogue: BookOpen,
  rules: SlidersHorizontal,
  journal: ScrollText,
  appointments: CalendarDays,
  messages: MessagesSquare,
  accounts: UserRoundPlus,
}

/** Pastille de messages non lus : un chiffre à l'écran, une phrase pour un lecteur d'écran. */
function NavBadge({ count, className }: { count?: number; className?: string }) {
  const t = useT()
  if (!count) return null
  return (
    <span
      className={cn(
        "tabular flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold text-primary-foreground",
        className,
      )}
    >
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">, {t.nav.unread(count)}</span>
    </span>
  )
}

function isActive(pathname: string, item: NavItem) {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
}

export function SidebarNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname()
  return (
    <ul className="flex flex-col gap-0.5">
      {items.map((item) => {
        const Icon = NAV_ICONS[item.icon]
        const active = isActive(pathname, item)
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium text-sidebar-foreground/80 transition-colors outline-none",
                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring",
                active && "bg-sidebar-accent font-semibold text-sidebar-accent-foreground",
              )}
            >
              <Icon className={cn("size-[18px] shrink-0", active ? "text-primary" : "opacity-70")} aria-hidden="true" />
              {item.label}
              <NavBadge count={item.badge} className="ml-auto" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname()
  return (
    <ul className="mx-auto flex max-w-xl items-stretch justify-around">
      {items.filter((item) => !item.secondary).map((item) => {
        const Icon = NAV_ICONS[item.icon]
        const active = isActive(pathname, item)
        return (
          <li key={item.href} className="min-w-0 flex-1">
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-[11px] leading-tight font-medium text-muted-foreground outline-none",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                active && "text-foreground",
              )}
            >
              <span
                className={cn(
                  "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                  active && "bg-selected text-primary",
                )}
              >
                <Icon className="size-[18px]" aria-hidden="true" />
                <NavBadge count={item.badge} className="absolute -top-1 right-0" />
              </span>
              <span className="w-full truncate text-center">{item.label}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
