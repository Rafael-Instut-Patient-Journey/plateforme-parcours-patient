"use client";

import { useState } from "react";
import { CalendarPlus, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-action";
import { convokeHdjAction, scheduleHdjAction } from "@/modules/pathways/actions";

export type SessionOption = { value: string; label: string; full: boolean };

/** Picks a day-hospital session for a patient. */
export function ScheduleHdj({
  pathwayId,
  patientName,
  sessions,
}: {
  pathwayId: string;
  patientName: string;
  sessions: SessionOption[];
}) {
  const [value, setValue] = useState("");
  const { pending, run } = useServerAction();
  return (
    <div className="flex flex-wrap gap-2">
      <Select value={value} onValueChange={setValue}>
        <SelectTrigger className="w-64" aria-label={`Séance d'hôpital de jour pour ${patientName}`}>
          <SelectValue placeholder="Choisir une séance" />
        </SelectTrigger>
        <SelectContent>
          {sessions.map((s) => (
            <SelectItem key={s.value} value={s.value} disabled={s.full}>
              {s.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        disabled={!value || pending}
        onClick={() =>
          run(
            () => scheduleHdjAction(pathwayId, value),
            () => setValue(""),
          )
        }
      >
        <CalendarPlus aria-hidden />
        Réserver
      </Button>
    </div>
  );
}

/** Sends the convocation (simulated e-mail and SMS). */
export function ConvokeHdj({ pathwayId, patientName }: { pathwayId: string; patientName: string }) {
  const { pending, run } = useServerAction();
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={pending}
      aria-label={`Convoquer ${patientName}`}
      onClick={() => run(() => convokeHdjAction(pathwayId))}
    >
      <Send aria-hidden />
      Convoquer
    </Button>
  );
}
