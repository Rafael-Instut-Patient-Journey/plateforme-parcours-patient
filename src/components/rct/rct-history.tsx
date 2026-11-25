import { Users } from "lucide-react";
import { capitalize, formatDayLong } from "@/lib/format";

/** Concertations of a patient, in the patient file. */
export function RctHistory({
  items,
}: {
  items: {
    id: string;
    reason: string;
    decision: string | null;
    meeting: { date: Date };
    proposedBy: { name: string };
  }[];
}) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="patient-rct" className="space-y-2">
      <h2 id="patient-rct" className="flex items-center gap-2 font-semibold">
        <Users className="size-4" aria-hidden />
        Concertations ({items.length})
      </h2>
      <ol className="space-y-2">
        {items.map((item) => (
          <li key={item.id} className="bg-card rounded-xl border p-3 text-sm">
            <p className="text-muted-foreground text-xs">
              {capitalize(formatDayLong(item.meeting.date))} · proposé par {item.proposedBy.name}
            </p>
            <p>{item.reason}</p>
            <p className="mt-1">
              <span className="font-medium">Décision : </span>
              {item.decision ?? <span className="text-muted-foreground">en attente</span>}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
