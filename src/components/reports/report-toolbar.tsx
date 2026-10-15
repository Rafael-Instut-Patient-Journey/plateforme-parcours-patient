"use client";

import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Screen-only actions above the report (never printed). */
export function ReportToolbar({ backHref, backLabel }: { backHref: string; backLabel: string }) {
  return (
    <div className="mx-auto mb-6 flex max-w-[210mm] flex-wrap items-center justify-between gap-4 print:hidden">
      <Link
        href={backHref}
        className="text-muted-foreground inline-flex items-center gap-1 text-sm hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {backLabel}
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <p id="report-print-hint" className="text-muted-foreground max-w-72 text-xs">
          Pour télécharger le rapport, choisissez « Enregistrer au format PDF » dans la fenêtre
          d&apos;impression.
        </p>
        <Button size="lg" onClick={() => window.print()} aria-describedby="report-print-hint">
          <Printer aria-hidden />
          Imprimer / Télécharger en PDF
        </Button>
      </div>
    </div>
  );
}
