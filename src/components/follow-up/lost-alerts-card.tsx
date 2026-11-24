import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { InstituteBadge } from "@/components/status-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { LostAlert } from "@/modules/follow-up/service";
import { LostDecision } from "./follow-up-controls";

/** Open pathways showing « perdu de vue » signals, for the coordinator's decision. */
export function LostAlertsCard({ alerts }: { alerts: LostAlert[] }) {
  if (alerts.length === 0) return null;
  return (
    <Card className="border-destructive/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <AlertTriangle className="text-destructive size-5" aria-hidden />
          Possibles perdus de vue ({alerts.length})
        </CardTitle>
        <CardDescription>
          Signalés automatiquement : à vous de décider de maintenir le patient dans le parcours ou
          de le déclarer perdu de vue.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {alerts.map((alert) => {
            const name = `${alert.patient.firstName} ${alert.patient.lastName}`;
            return (
              <li
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <span className="text-sm">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/coordination/patients/${alert.patient.id}`}
                      className="font-medium hover:underline"
                    >
                      {name}
                    </Link>
                    <InstituteBadge institute={alert.patient.institute} />
                  </span>
                  <span className="text-muted-foreground block text-xs">
                    {alert.signals.join(" · ")}
                    {alert.coordinator ? ` · référente : ${alert.coordinator.name}` : ""}
                  </span>
                </span>
                <LostDecision pathwayId={alert.id} patientName={name} />
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
