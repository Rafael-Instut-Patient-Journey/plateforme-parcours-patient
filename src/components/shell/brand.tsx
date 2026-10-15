import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export function Brand({ href, subtitle }: { href: string; subtitle: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-lg">
      <Logo px={36} className="size-9" />
      <span className="leading-tight">
        <span className="text-brand-navy block text-sm font-semibold">Institut Rafaël</span>
        <span className="text-muted-foreground block text-xs">{subtitle}</span>
      </span>
    </Link>
  );
}
