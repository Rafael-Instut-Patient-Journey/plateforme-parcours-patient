"use client"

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

export function AccountMenu({ name, role, signOutLabel }: { name: string; role: string; signOutLabel: string }) {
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
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut aria-hidden="true" />
          {signOutLabel}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
