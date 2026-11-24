import { CircleCheck, CircleX, FileSignature } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate } from "@/lib/format";
import { CONSENT_LABELS } from "@/modules/charter/schemas";
import type { CharterView } from "@/modules/charter/service";
import { CharterDialog } from "./charter-dialog";

/** The signed charter and its three consents; the coordination records it. */
export function CharterCard({
  patientId,
  charter,
  manage = false,
}: {
  patientId: string;
  charter: CharterView | null;
  manage?: boolean;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <FileSignature className="text-primary size-5" aria-hidden />
          Charte patient
        </CardTitle>
        <CardDescription>
          {charter
            ? `Signée le ${formatDate(charter.signedAt)}`
            : "Pas encore signée : elle l'est pendant l'hôpital de jour."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {charter ? (
          <ul className="space-y-2 text-sm">
            {(Object.keys(CONSENT_LABELS) as (keyof typeof CONSENT_LABELS)[]).map((key) => (
              <li key={key} className="flex gap-2">
                {charter[key] ? (
                  <CircleCheck className="text-success mt-0.5 size-4 shrink-0" aria-hidden />
                ) : (
                  <CircleX className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden />
                )}
                <span>
                  <span className="sr-only">{charter[key] ? "Accepté : " : "Refusé : "}</span>
                  {CONSENT_LABELS[key]}
                  {charter[key] ? null : <span className="text-muted-foreground"> (refusé)</span>}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {manage ? (
          <CharterDialog
            patientId={patientId}
            defaultValues={
              charter
                ? {
                    signedAt: charter.signedAt.toISOString().slice(0, 10),
                    researchConsent: charter.researchConsent,
                    sharingConsent: charter.sharingConsent,
                    softwareConsent: charter.softwareConsent,
                  }
                : undefined
            }
          />
        ) : null}
      </CardContent>
    </Card>
  );
}
