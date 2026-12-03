"use client";

import { ShieldAlert } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "cn";
import { Badge } from "@/components/ui/badge";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { useAuditEvents, type AuditEvent } from "../../../api/identity_access";
import { usePatients } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { SelectField } from "../../../components/forms/SelectField";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatTime, formatWeekday } from "../../../lib/format";
import { instituteDate } from "../../../lib/time";
import { readAction } from "./auditActions";

// The backend sends this many events at most per page; a full page means there may be more.
const PAGE_SIZE = 200;
// Table cells: aligned columns on a desktop, plain stacked lines on a phone.
const CELL = "px-4 py-2.5 align-top whitespace-normal max-md:block max-md:p-0";
const HEAD = "h-10 px-4 text-xs font-medium text-muted-foreground";

/** One event's action: its plain name first, the recorded code below it for precision. */
function ActionCell({ code }: { code: string }) {
  const { t } = useTranslation();
  const action = readAction(code);
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {action.labelKey ? (
          <span className="font-medium">{t(`audit.actions.${action.labelKey}`)}</span>
        ) : (
          <code className="font-mono text-sm break-all">{code}</code>
        )}
        {action.denied && <Badge variant="destructive">{t("audit.denied")}</Badge>}
      </span>
      {action.labelKey && (
        <code className="font-mono text-xs break-all text-muted-foreground">
          <span className="sr-only">{t("audit.code")} </span>
          {code}
        </code>
      )}
    </span>
  );
}

/** Events of one page, grouped by the Institute's day, newest first as the API sends them. */
function byDay(events: AuditEvent[]): { day: string; events: AuditEvent[] }[] {
  const days: { day: string; events: AuditEvent[] }[] = [];
  for (const event of events) {
    const day = instituteDate(event.occurred_at);
    const last = days.at(-1);
    if (last?.day === day) last.events.push(event);
    else days.push({ day, events: [event] });
  }
  return days;
}

export function AuditPage() {
  const { t } = useTranslation();
  const [patientId, setPatientId] = useState<string | null>(null);
  const [before, setBefore] = useState<string | null>(null);
  const [deniedOnly, setDeniedOnly] = useState(false);
  const events = useAuditEvents(patientId, before);
  // Administrative identities only (names), so an event reads "Alex Synthetic" rather than an id.
  const patients = usePatients("");
  const names = useMemo(
    () => new Map((patients.data ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`])),
    [patients.data],
  );
  const sortedPatients = useMemo(
    () => [...(patients.data ?? [])].sort((a, b) => a.last_name.localeCompare(b.last_name)),
    [patients.data],
  );

  const patientLabel = (id: string) => names.get(id) ?? t("audit.unknownPatient", { id: id.slice(0, 8) });

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("audit.title")} />
      <p className="mb-6 max-w-3xl text-sm text-muted-foreground">{t("audit.intro")}</p>
      <div className="mb-6 flex flex-wrap items-start gap-x-6 gap-y-4 border-y border-border py-4">
        <SelectField
          className="w-full sm:w-72"
          label={t("audit.patientSelect")}
          value={patientId ?? ""}
          onChange={(event) => {
            setPatientId(event.target.value || null);
            setBefore(null);
          }}
        >
          <option value="">{t("audit.allPatients")}</option>
          {sortedPatients.map((p) => (
            <option key={p.id} value={p.id}>
              {p.last_name.toUpperCase()} {p.first_name}
            </option>
          ))}
        </SelectField>
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium" id="audit-show">
            {t("audit.show")}
          </span>
          <Segmented
            aria-labelledby="audit-show"
            value={deniedOnly ? "denied" : "all"}
            onValueChange={(value) => setDeniedOnly(value === "denied")}
          >
            <SegmentedItem value="all">{t("audit.showAll")}</SegmentedItem>
            <SegmentedItem value="denied">{t("audit.showDenied")}</SegmentedItem>
          </Segmented>
        </div>
      </div>
      <QueryState query={events} empty={{ isEmpty: (list) => list.length === 0, title: t("audit.empty") }}>
        {(list) => {
          const deniedCount = list.filter((e) => readAction(e.action).denied).length;
          const shown = deniedOnly ? list.filter((e) => readAction(e.action).denied) : list;
          return (
            <>
              <p
                className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
                role="status"
              >
                <span>{t("audit.loaded", { count: list.length })}</span>
                <span aria-hidden="true">·</span>
                <span className={cn("inline-flex items-center gap-1.5", deniedCount > 0 && "text-destructive")}>
                  <ShieldAlert size={16} strokeWidth={1.7} aria-hidden="true" />
                  {t("audit.deniedCount", { count: deniedCount })}
                </span>
              </p>
              {shown.length === 0 ? (
                <p className="rounded-card border border-border bg-card px-4 py-6 text-sm text-muted-foreground">
                  {t("audit.noDenied")}
                </p>
              ) : (
                <div className="overflow-hidden rounded-card border border-border bg-card">
                  <Table className="max-md:block">
                    <TableHeader className="max-md:sr-only">
                      <TableRow className="hover:bg-transparent">
                        <TableHead scope="col" className={cn(HEAD, "w-24")}>
                          {t("audit.time")}
                        </TableHead>
                        <TableHead scope="col" className={HEAD}>
                          {t("audit.action")}
                        </TableHead>
                        <TableHead scope="col" className={HEAD}>
                          {t("audit.who")}
                        </TableHead>
                        <TableHead scope="col" className={HEAD}>
                          {t("audit.patient")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody className="max-md:block">
                      {byDay(shown).map(({ day, events: dayEvents }) => (
                        <Fragment key={day}>
                          <TableRow className="bg-muted hover:bg-muted max-md:block">
                            <th
                              colSpan={4}
                              scope="colgroup"
                              className="px-4 py-2 text-left text-sm font-semibold first-letter:uppercase max-md:block"
                            >
                              {formatWeekday(dayEvents[0].occurred_at)}
                            </th>
                          </TableRow>
                          {dayEvents.map((e) => {
                            const denied = readAction(e.action).denied;
                            return (
                              <TableRow
                                key={e.id}
                                data-denied={denied || undefined}
                                className={cn(
                                  "max-md:flex max-md:flex-col max-md:gap-1 max-md:px-4 max-md:py-3",
                                  denied &&
                                    "bg-destructive-soft/40 hover:bg-destructive-soft/60 max-md:border-l-2 max-md:border-l-destructive",
                                )}
                              >
                                <TableCell
                                  className={cn(
                                    CELL,
                                    "text-muted-foreground tabular-nums md:border-l-2 md:border-l-transparent",
                                    denied && "md:border-l-destructive",
                                  )}
                                >
                                  {formatTime(e.occurred_at)}
                                </TableCell>
                                <TableCell className={CELL}>
                                  <ActionCell code={e.action} />
                                </TableCell>
                                <TableCell className={CELL}>
                                  <span className="font-medium">{e.actor_name || t("audit.unknown")}</span>
                                  {e.actor_role && (
                                    <span className="text-muted-foreground"> · {t(`labels.role.${e.actor_role}`)}</span>
                                  )}
                                </TableCell>
                                <TableCell className={cn(CELL, "max-md:text-muted-foreground")}>
                                  {e.patient_id ? (
                                    <span title={e.patient_id}>
                                      <span className="md:sr-only">{t("audit.patientLabel")} </span>
                                      {patientLabel(e.patient_id)}
                                    </span>
                                  ) : (
                                    <span className="max-md:hidden" aria-label={t("audit.noPatient")}>
                                      —
                                    </span>
                                  )}
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </Fragment>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
              <div className="mt-5 mb-8 flex flex-wrap gap-2">
                {before && (
                  <Button variant="secondary" onClick={() => setBefore(null)}>
                    {t("audit.newest")}
                  </Button>
                )}
                {list.length >= PAGE_SIZE && (
                  <Button variant="secondary" onClick={() => setBefore(list[list.length - 1].occurred_at)}>
                    {t("audit.more")}
                  </Button>
                )}
              </div>
            </>
          );
        }}
      </QueryState>
    </div>
  );
}
