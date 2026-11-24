import { Route, Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { practitionerTitle } from "@/modules/auth/disciplines";
import type { DoctorOption } from "@/modules/auth/service";
import type { CareTeamMemberView } from "@/modules/care-team/service";
import { AddCareTeamMember, RemoveCareTeamMember } from "./care-team-controls";

/**
 * The soignants who follow the patient (their access scope) and the referring
 * coordinator. The coordination manages the team; everyone else reads it.
 */
export function CareTeamCard({
  patientId,
  coordinatorName,
  members,
  candidates,
  manage = false,
}: {
  patientId: string;
  coordinatorName: string | null;
  members: CareTeamMemberView[];
  /** Soignants who could join (coordination only). */
  candidates?: DoctorOption[];
  manage?: boolean;
}) {
  const memberIds = new Set(members.map((m) => m.user.id));
  const available = (candidates ?? []).filter((c) => c.role === "SOIGNANT" && !memberIds.has(c.id));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Users className="text-primary size-5" aria-hidden />
          Équipe de soin
        </CardTitle>
        <CardDescription>Seuls ces soignants ont accès au dossier.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="flex items-center gap-2 text-sm">
          <Route className="text-muted-foreground size-4 shrink-0" aria-hidden />
          <span>
            <span className="text-muted-foreground">Coordinatrice référente : </span>
            <span className="font-medium">{coordinatorName ?? "à désigner"}</span>
          </span>
        </p>
        {members.length === 0 ? (
          <EmptyState compact icon={Users} title="Aucun soignant pour le moment" />
        ) : (
          <ul className="divide-y text-sm">
            {members.map((member) => (
              <li key={member.id} className="flex items-center justify-between gap-2 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">{member.user.name}</span>
                  <span className="text-muted-foreground block text-xs">
                    {practitionerTitle(member.user)}
                  </span>
                </span>
                {manage ? (
                  <RemoveCareTeamMember
                    patientId={patientId}
                    userId={member.user.id}
                    name={member.user.name}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {manage && available.length > 0 ? (
          <AddCareTeamMember patientId={patientId} candidates={available} />
        ) : null}
      </CardContent>
    </Card>
  );
}
