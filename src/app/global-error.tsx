"use client";

import "./globals.css";

/** Last-resort boundary (root layout failure): renders its own document. */
export default function GlobalError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="fr">
      <body className="flex min-h-dvh items-center justify-center px-4 font-sans">
        <title>Erreur — Parcours patient</title>
        <div role="alert" className="max-w-md space-y-4 text-center">
          <h1 className="text-2xl font-semibold">Un problème est survenu</h1>
          <p className="text-muted-foreground">
            La plateforme n&apos;a pas pu s&apos;afficher. Veuillez réessayer dans quelques
            instants.
          </p>
          <button
            type="button"
            onClick={() => retry()}
            className="bg-primary text-primary-foreground rounded-lg px-5 py-2.5 font-medium"
          >
            Réessayer
          </button>
        </div>
      </body>
    </html>
  );
}
