"use client";

import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import type { Area } from "@/modules/auth/roles";
import { AREA_LABELS } from "./nav-config";
import { NavLinks } from "./nav-links";

export function MobileNav({ area }: { area: Area }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Ouvrir le menu">
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-4">
        <SheetHeader className="px-0">
          <SheetTitle>{AREA_LABELS[area]}</SheetTitle>
        </SheetHeader>
        <NavLinks area={area} variant="sidebar" onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}
