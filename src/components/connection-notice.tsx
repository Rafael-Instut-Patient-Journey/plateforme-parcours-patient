import { WifiOff } from "lucide-react";

/** Shown by the live (polled) boards when the last refresh failed; polling keeps retrying. */
export function ConnectionNotice({ what }: { what?: string }) {
  return (
    <p
      role="status"
      className="bg-warning-soft text-warning flex items-center gap-2 rounded-lg px-3 py-2 text-sm"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {what ? `Impossible d'actualiser ${what} : ` : "Connexion interrompue, "}
      nouvelle tentative en cours…
    </p>
  );
}
