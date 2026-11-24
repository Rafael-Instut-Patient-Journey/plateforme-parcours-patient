"use client";

import { useState } from "react";
import { UserMinus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-action";
import { practitionerTitle } from "@/modules/auth/disciplines";
import type { DoctorOption } from "@/modules/auth/service";
import { addCareTeamMemberAction, removeCareTeamMemberAction } from "@/modules/care-team/actions";

export function AddCareTeamMember({
  patientId,
  candidates,
}: {
  patientId: string;
  candidates: DoctorOption[];
}) {
  const [selected, setSelected] = useState("");
  const { pending, run } = useServerAction();

  return (
    <div className="flex gap-2">
      <Select value={selected} onValueChange={setSelected}>
        <SelectTrigger className="min-w-0 flex-1" aria-label="Soignant à ajouter">
          <SelectValue placeholder="Ajouter un soignant" />
        </SelectTrigger>
        <SelectContent>
          {candidates.map((c) => (
            <SelectItem key={c.id} value={c.id}>
              {c.name} · {practitionerTitle(c)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="outline"
        disabled={!selected || pending}
        onClick={() =>
          run(
            () => addCareTeamMemberAction(patientId, selected),
            () => setSelected(""),
          )
        }
      >
        <UserPlus aria-hidden />
        Ajouter
      </Button>
    </div>
  );
}

export function RemoveCareTeamMember({
  patientId,
  userId,
  name,
}: {
  patientId: string;
  userId: string;
  name: string;
}) {
  const { pending, run } = useServerAction();
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      disabled={pending}
      aria-label={`Retirer ${name} de l'équipe de soin`}
      onClick={() => run(() => removeCareTeamMemberAction(patientId, userId))}
    >
      <UserMinus aria-hidden />
    </Button>
  );
}
