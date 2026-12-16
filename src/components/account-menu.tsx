"use client"

import Link from "next/link"
import { LogOut } from "lucide-react"
import { signOut } from "@/app/connexion/actions"
import { initials } from "@/lib/format"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { NavItem } from "./nav-config"
import { NAV_ICONS } from "./nav-links"

export function AccountMenu({
  name,
  role,
  signOutLabel,
  items,
}: {
  name: string
  role: string
  signOutLabel: string
  /** Pages secondaires, absentes de la barre du bas. */
  items: NavItem[]
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${name}, ${role}`}
        className="flex size-11 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="flex size-9 items-center justify-center rounded-full bg-muted text-xs font-semibold">
          {initials(name)}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel className="leading-tight">
          <div className="text-sm font-semibold text-foreground">{name}</div>
          <div className="text-xs font-normal text-muted-foreground">{role}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {items.map((item) => {
          const Icon = NAV_ICONS[item.icon]
          return (
            <DropdownMenuItem key={item.href} asChild className="min-h-11 gap-2.5 px-2">
              <Link href={item.href}>
                <Icon aria-hidden="true" />
                {item.label}
              </Link>
            </DropdownMenuItem>
          )
        })}
        {items.length ? <DropdownMenuSeparator /> : null}
        <DropdownMenuItem className="min-h-11 gap-2.5 px-2" onSelect={() => void signOut()}>
          <LogOut aria-hidden="true" />
          {signOutLabel}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
