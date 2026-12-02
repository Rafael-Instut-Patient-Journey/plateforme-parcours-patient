"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function Nav({ items }: { items: { href: string; label: string }[] }) {
  const chemin = usePathname();

  return (
    <nav className="onglets" aria-label="Sections">
      {items.map((item) => {
        const racine = item.href.split("/").length === 2;
        const actif = racine
          ? chemin === item.href
          : chemin.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            className="onglet"
            aria-current={actif ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
