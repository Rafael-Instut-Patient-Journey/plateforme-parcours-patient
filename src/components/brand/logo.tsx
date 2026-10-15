import Image from "next/image";
import logoNavy from "@/assets/brand/logo-institut-rafael.png";
import logoWhite from "@/assets/brand/logo-institut-rafael-blanc.png";
import { cn } from "@/lib/utils";

/**
 * Institut Rafaël logo mark. Decorative by default (the name is always written
 * next to it); pass `label` when the mark stands alone.
 * Size it with a `size-*` class; `px` is the largest rendered size, for srcset.
 */
export function Logo({
  variant = "navy",
  px = 32,
  label,
  className,
}: {
  variant?: "navy" | "white";
  px?: number;
  label?: string;
  className?: string;
}) {
  return (
    <Image
      src={variant === "white" ? logoWhite : logoNavy}
      alt={label ?? ""}
      width={px}
      height={px}
      className={cn("shrink-0 select-none", className)}
    />
  );
}
