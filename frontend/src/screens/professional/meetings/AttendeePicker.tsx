import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useCareStaff } from "../../../api/care_team";
import type { Person } from "../../../api/meetings";
import { TextField } from "../../../components/forms/TextField";
import { Checkbox } from "@/components/ui/checkbox";

type Props = {
  selected: Set<string>;
  onChange: (next: Set<string>) => void;
  /** People already invited, kept even if the staff list doesn't show them (reception). */
  known: Person[];
  meId?: string;
};

/** Colleagues to invite: a short searchable list with a box to tick for each. */
export function AttendeePicker({ selected, onChange, known, meId }: Props) {
  const { t } = useTranslation();
  const staff = useCareStaff();
  const [search, setSearch] = useState("");

  const people = new Map<string, { name: string; detail?: string | null }>();
  for (const p of known) people.set(p.id, { name: p.full_name });
  for (const u of staff.data ?? []) people.set(u.id, { name: u.full_name, detail: u.discipline });
  if (meId) people.delete(meId);
  const needle = search.trim().toLocaleLowerCase();
  const shown = [...people.entries()]
    .filter(([id, p]) => selected.has(id) || p.name.toLocaleLowerCase().includes(needle))
    .sort(([a, p], [b, q]) => Number(selected.has(b)) - Number(selected.has(a)) || p.name.localeCompare(q.name));

  function toggle(id: string, on: boolean) {
    const next = new Set(selected);
    if (on) next.add(id);
    else next.delete(id);
    onChange(next);
  }

  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-2 text-sm font-medium">{t("meetings.attendees", { count: selected.size })}</legend>
      <TextField
        label={t("meetings.searchColleague")}
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {staff.isError && <p className="text-sm text-destructive">{t("meetings.staffFailed")}</p>}
      <ul className="max-h-60 overflow-y-auto rounded-lg border border-border">
        {shown.map(([id, p]) => (
          <li key={id} className="border-b border-border last:border-b-0">
            <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-accent">
              <Checkbox checked={selected.has(id)} onCheckedChange={(on) => toggle(id, on === true)} />
              <span className="min-w-0 text-sm">
                {p.name}
                {p.detail && <span className="text-muted-foreground"> · {p.detail}</span>}
              </span>
            </label>
          </li>
        ))}
        {shown.length === 0 && <li className="px-3 py-3 text-sm text-muted-foreground">{t("meetings.noColleague")}</li>}
      </ul>
    </fieldset>
  );
}
