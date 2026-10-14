"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Fallback shown by the error boundaries. Server error details are never
 * displayed (Next.js hides them in production); only the reference is shown.
 */
export function ErrorPanel({
  error,
  retry,
  homeHref = "/",
  homeLabel = "Retour à l'accueil",
}: {
  error: Error & { digest?: string };
  retry: () => void;
  homeHref?: string;
  homeLabel?: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div
      role="alert"
      className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center"
    >
      <span className="bg-warning-soft text-warning flex size-12 items-center justify-center rounded-full">
        <TriangleAlert className="size-6" aria-hidden />
      </span>
      <h1 className="text-2xl font-semibold">Un problème est survenu</h1>
      <p className="text-muted-foreground">
        Cette page n&apos;a pas pu s&apos;afficher. Veuillez réessayer dans quelques instants ; si
        le problème persiste, contactez le secrétariat.
      </p>
      {error.digest ? (
        <p className="text-muted-foreground text-xs">Référence : {error.digest}</p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-2">
        <Button onClick={() => retry()} size="lg">
          <RotateCw aria-hidden />
          Réessayer
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href={homeHref}>{homeLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
