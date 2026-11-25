import Link from "next/link";
import { CalendarClock, History, Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { capitalize, formatDateTime, formatDayLong, formatTime } from "@/lib/format";
import type { CurrentUser } from "@/modules/auth/types";
import { PATHWAY_CONFIG } from "@/modules/pathways/config";
import { getUpcomingMeeting, listPastMeetings, listRctCandidates } from "@/modules/rct/service";
import { AddRctItemDialog, RctDecisionDialog, RemoveRctItemButton } from "./rct-controls";

type Item = {
  id: string;
  reason: string;
  decision: string | null;
  decidedAt: Date | null;
  patient: { id: string; firstName: string; lastName: string };
  proposedBy: { name: string };
  decidedBy: { name: string } | null;
  canOpen: boolean;
};

function ItemView({
  item,
  basePath,
  actions,
}: {
  item: Item;
  basePath: string;
  actions?: React.ReactNode;
}) {
  const name = `${item.patient.firstName} ${item.patient.lastName}`;
  return (
    <li className="space-y-1.5 py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">
            {item.canOpen ? (
              <Link href={`${basePath}/patients/${item.patient.id}`} className="hover:underline">
                {name}
              </Link>
            ) : (
              name
            )}
          </p>
          <p className="text-sm">{item.reason}</p>
          <p className="text-muted-foreground text-xs">Proposé par {item.proposedBy.name}</p>
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {item.decision ? (
        <p className="bg-success-soft rounded-lg px-3 py-2 text-sm">
          <span className="font-medium">Décision : </span>
          {item.decision}
          {item.decidedBy ? (
            <span className="text-muted-foreground block text-xs">
              {item.decidedBy.name}
              {item.decidedAt ? ` · ${formatDateTime(item.decidedAt)}` : ""}
            </span>
          ) : null}
        </p>
      ) : null}
    </li>
  );
}

const meetingLabel = (date: Date) => `${capitalize(formatDayLong(date))} à ${formatTime(date)}`;

/** The weekly meeting: next agenda, decisions, and past meetings. */
export async function RctBoard({ user, basePath }: { user: CurrentUser; basePath: string }) {
  const [upcoming, past, candidates] = await Promise.all([
    getUpcomingMeeting(user),
    listPastMeetings(user),
    listRctCandidates(user),
  ]);
  const label = meetingLabel(upcoming.date);

  return (
    <>
      <PageHeader
        title="Concertation transdisciplinaire"
        description={`Chaque semaine, le ${["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][PATHWAY_CONFIG.rctWeekday]} à ${PATHWAY_CONFIG.rctTime.replace(":", " h ")} : l'équipe discute des patients inscrits et consigne ses décisions.`}
        actions={<AddRctItemDialog candidates={candidates} meetingLabel={label} />}
      />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarClock className="text-primary size-5" aria-hidden />
              Prochaine réunion : {label}
            </CardTitle>
            <CardDescription>
              {upcoming.items.length} patient{upcoming.items.length > 1 ? "s" : ""} à l&apos;ordre
              du jour.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {upcoming.items.length === 0 ? (
              <EmptyState
                compact
                icon={Users}
                title="Aucun patient inscrit"
                description="Inscrivez un patient pour demander l'avis de l'équipe."
              />
            ) : (
              <ul className="divide-y">
                {upcoming.items.map((item) => {
                  const name = `${item.patient.firstName} ${item.patient.lastName}`;
                  return (
                    <ItemView
                      key={item.id}
                      item={item}
                      basePath={basePath}
                      actions={
                        item.decision ? null : (
                          <>
                            <RctDecisionDialog itemId={item.id} patientName={name} />
                            {item.canRemove ? (
                              <RemoveRctItemButton itemId={item.id} patientName={name} />
                            ) : null}
                          </>
                        )
                      }
                    />
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>

        <section aria-labelledby="rct-history" className="space-y-3">
          <h2 id="rct-history" className="flex items-center gap-2 font-semibold">
            <History className="size-4" aria-hidden />
            Réunions précédentes
          </h2>
          {past.length === 0 ? (
            <p className="text-muted-foreground text-sm">Aucune réunion passée.</p>
          ) : (
            past.map((meeting) => (
              <Card key={meeting.id} className="gap-2 py-4">
                <CardHeader className="px-4">
                  <CardTitle className="text-sm">{meetingLabel(meeting.date)}</CardTitle>
                </CardHeader>
                <CardContent className="px-4">
                  <ul className="divide-y">
                    {meeting.items.map((item) => (
                      <ItemView key={item.id} item={item} basePath={basePath} />
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))
          )}
        </section>
      </div>
    </>
  );
}
