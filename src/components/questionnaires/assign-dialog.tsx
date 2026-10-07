"use client";

import { useMemo, useState } from "react";
import { Search, Send } from "lucide-react";
import { InstituteBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Institute } from "@/generated/prisma/enums";
import { useServerAction } from "@/hooks/use-action";
import { assignQuestionnaireAction } from "@/modules/questionnaires/actions";

type PatientOption = { id: string; firstName: string; lastName: string; institute: Institute };

/** Sends a published questionnaire to one patient or a batch of patients (simulated). */
export function AssignDialog({
  questionnaireId,
  title,
  patients,
}: {
  questionnaireId: string;
  title: string;
  patients: PatientOption[];
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const { pending, run } = useServerAction();

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return patients.filter((p) => !q || `${p.firstName} ${p.lastName}`.toLowerCase().includes(q));
  }, [patients, query]);

  const toggle = (id: string, checked: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  const selectWhere = (predicate: (p: PatientOption) => boolean) =>
    setSelected(new Set(patients.filter(predicate).map((p) => p.id)));

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setSelected(new Set());
          setQuery("");
        }
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Send aria-hidden />
          Envoyer à des patients
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Envoyer « {title} »</DialogTitle>
          <DialogDescription>
            Envoi simulé pour la démonstration : le questionnaire apparaît dans l&apos;espace des
            patients sélectionnés.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="relative">
            <Search
              className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
              aria-hidden
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un patient"
              aria-label="Rechercher un patient"
              className="pl-8"
            />
          </div>
          <div className="flex flex-wrap gap-2 text-sm" role="group" aria-label="Sélection rapide">
            <Button size="xs" variant="secondary" onClick={() => selectWhere(() => true)}>
              Tous ({patients.length})
            </Button>
            <Button
              size="xs"
              variant="secondary"
              onClick={() => selectWhere((p) => p.institute === "RAFAEL")}
            >
              Institut Rafaël
            </Button>
            <Button
              size="xs"
              variant="secondary"
              onClick={() => selectWhere((p) => p.institute === "HARTMANN")}
            >
              Institut Hartmann
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setSelected(new Set())}>
              Aucun
            </Button>
          </div>
          <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border">
            {visible.map((patient) => {
              const id = `assign-${patient.id}`;
              return (
                <li key={patient.id}>
                  <label
                    htmlFor={id}
                    className="hover:bg-muted/60 flex cursor-pointer items-center gap-3 px-3 py-2.5"
                  >
                    <Checkbox
                      id={id}
                      checked={selected.has(patient.id)}
                      onCheckedChange={(checked) => toggle(patient.id, checked === true)}
                    />
                    <span className="flex-1 text-sm">
                      {patient.lastName.toUpperCase()} {patient.firstName}
                    </span>
                    <InstituteBadge institute={patient.institute} />
                  </label>
                </li>
              );
            })}
            {visible.length === 0 ? (
              <li className="text-muted-foreground p-4 text-center text-sm">
                Aucun patient trouvé.
              </li>
            ) : null}
          </ul>
          <p className="text-muted-foreground text-sm" aria-live="polite">
            {selected.size} patient{selected.size > 1 ? "s" : ""} sélectionné
            {selected.size > 1 ? "s" : ""}
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Annuler
          </Button>
          <Button
            disabled={pending || selected.size === 0}
            onClick={() =>
              run(
                () => assignQuestionnaireAction({ questionnaireId, patientIds: [...selected] }),
                () => setOpen(false),
              )
            }
          >
            <Send aria-hidden />
            Envoyer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
