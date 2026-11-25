"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Bell, BellDot } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { NotificationItem } from "@/modules/notifications/rules";

async function fetchNotifications(): Promise<NotificationItem[]> {
  const response = await fetch("/api/notifications", { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()).items;
}

/** What is waiting for the user, recomputed every 30 seconds. */
export function NotificationBell() {
  const { data = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    refetchInterval: 30_000,
  });
  const total = data.reduce((sum, item) => sum + item.count, 0);
  const label =
    total > 0 ? `Notifications : ${total} élément${total > 1 ? "s" : ""}` : "Notifications";
  const Icon = total > 0 ? BellDot : Bell;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} className="relative">
          <Icon aria-hidden />
          {total > 0 ? (
            <span
              aria-hidden
              className="bg-destructive text-primary-foreground absolute -top-0.5 -right-0.5 min-w-4 rounded-full px-1 text-center text-[10px] leading-4 font-semibold tabular-nums"
            >
              {total > 99 ? "99+" : total}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuLabel>Notifications</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {data.length === 0 ? (
          <p className="text-muted-foreground px-2 py-3 text-sm">Rien de nouveau pour le moment.</p>
        ) : (
          data.map((item) => (
            <DropdownMenuItem key={item.key} asChild>
              <Link href={item.href} className="flex items-start gap-2">
                <span
                  aria-hidden
                  className={cn(
                    "mt-1.5 size-2 shrink-0 rounded-full",
                    item.urgent ? "bg-destructive" : "bg-primary",
                  )}
                />
                <span className="text-sm">{item.label}</span>
              </Link>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
