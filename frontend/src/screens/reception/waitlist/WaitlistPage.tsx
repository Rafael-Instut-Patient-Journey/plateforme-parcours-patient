"use client";

import { Hourglass } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useRemoveFromWaitlist, useWaitlist, type WaitlistEntry } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";
import { formatDate } from "../../../lib/format";
import { initials } from "../../../lib/initials";
import { paths } from "@/lib/paths";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";

/**
 * Everyone waiting for an earlier appointment, one card per practitioner, longest wait first.
 * Patients are added from their file; freed times are offered to them by the API on its own.
 */
export function WaitlistPage() {
  const { t } = useTranslation();
  const waitlist = useWaitlist();
  usePageTitle(t("waitlist.title"));

  return (
    <div>
      <h1 className="mb-3 text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("waitlist.title")}</h1>
      <p className="mb-7 max-w-2xl text-sm text-muted-foreground">{t("waitlist.intro")}</p>
      <QueryState
        query={waitlist}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("waitlist.empty"),
          children: <p>{t("waitlist.emptyHint")}</p>,
        }}
      >
        {(list) => (
          <div className="flex flex-col gap-6">
            {byPractitioner(list).map((entries) => (
              <PractitionerQueue key={entries[0].professional_id} entries={entries} />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  );
}

/** Practitioners in the order of their longest wait; the API already sorts entries by age. */
function byPractitioner(list: WaitlistEntry[]): WaitlistEntry[][] {
  const groups = new Map<string, WaitlistEntry[]>();
  for (const entry of list) {
    groups.set(entry.professional_id, [...(groups.get(entry.professional_id) ?? []), entry]);
  }
  return [...groups.values()];
}

function PractitionerQueue({ entries }: { entries: WaitlistEntry[] }) {
  const id = useId();
  const { professional_name: name, professional_discipline: discipline } = entries[0];
  return (
    <section className="overflow-hidden rounded-card border border-border bg-card shadow-card" aria-labelledby={id}>
      <div className="flex min-h-12 flex-wrap items-center gap-x-2.5 gap-y-1 border-b border-border bg-muted/60 px-4 py-2 md:px-5">
        <Hourglass className="text-primary" size={17} strokeWidth={1.75} aria-hidden="true" />
        <h2 id={id} className="text-sm font-semibold tracking-tight">
          {name}
        </h2>
        {discipline && <span className="text-sm text-muted-foreground">{discipline}</span>}
        <Badge variant="count">{entries.length}</Badge>
      </div>
      <ol className="divide-y divide-border">
        {entries.map((entry) => (
          <WaitingRow key={entry.id} entry={entry} />
        ))}
      </ol>
    </section>
  );
}

function WaitingRow({ entry }: { entry: WaitlistEntry }) {
  const { t } = useTranslation();
  const remove = useRemoveFromWaitlist();
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 md:flex-nowrap md:px-5">
      <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
        <Avatar className="size-10 shrink-0" aria-hidden="true">
          <AvatarFallback className="bg-primary-soft text-sm font-semibold text-primary">
            {initials(entry.patient_name)}
          </AvatarFallback>
        </Avatar>
        <div className="grid min-w-0 gap-1">
          <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <Link
              className="rounded-sm font-semibold text-foreground decoration-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              href={paths.reception.patient(entry.patient_id)}
              aria-label={t("waitlist.open", { name: entry.patient_name })}
            >
              {entry.patient_name}
            </Link>
            {entry.open_offers > 0 && (
              <Badge variant="info">{t("waitlist.offers", { count: entry.open_offers })}</Badge>
            )}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("waitlist.waitingSince", { date: formatDate(entry.created_at) })}
            {" · "}
            {t("waitlist.minutes", { minutes: entry.minutes })}
          </p>
          {entry.note && <p className="text-sm">{entry.note}</p>}
          {remove.isError && <FieldError role="alert">{t("waitlist.removeFailed")}</FieldError>}
        </div>
      </div>
      <Button
        variant="secondary"
        className="max-sm:ml-13"
        pending={remove.isPending}
        onClick={() => remove.mutate(entry.id)}
      >
        {t("waitlist.remove")}{" "}
        <span className="sr-only">
          {t("waitlist.removeFor", { name: entry.patient_name, professional: entry.professional_name })}
        </span>
      </Button>
    </li>
  );
}
