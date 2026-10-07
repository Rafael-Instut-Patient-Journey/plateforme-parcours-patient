import Link from "next/link";

// TODO charte : remplacer par le logo officiel de l'Institut Rafaël.
export function Brand({ href, subtitle }: { href: string; subtitle: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5 rounded-lg">
      <span
        aria-hidden
        className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg text-sm font-semibold"
      >
        IR
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold">Institut Rafaël</span>
        <span className="text-muted-foreground block text-xs">{subtitle}</span>
      </span>
    </Link>
  );
}
