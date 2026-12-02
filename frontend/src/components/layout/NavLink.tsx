"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  /** Light up only on this exact address, not on the pages below it. */
  end?: boolean;
};

/** A menu link that marks itself as the current page (aria-current), for styling and screen readers. */
export function NavLink({ href, end = false, ...rest }: Props) {
  const pathname = usePathname();
  const active = pathname === href || (!end && href !== "/" && pathname.startsWith(`${href}/`));
  return <Link href={href} aria-current={active ? "page" : undefined} {...rest} />;
}
