"use client";

import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

import { useAuditEvents } from "../../../api/identity_access";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { TextField } from "../../../components/forms/TextField";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatDate, formatTime } from "../../../lib/format";

// The backend sends this many events at most per page; a full page means there may be more.
const PAGE_SIZE = 200;
// Table cells: roomy on a desktop, plain stacked lines on a phone.
const CELL = "px-4 py-3 max-md:block max-md:p-0 max-md:whitespace-normal";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function AuditPage() {
  const { t } = useTranslation();
  const [draft, setDraft] = useState("");
  const [patientId, setPatientId] = useState<string | null>(null);
  const [before, setBefore] = useState<string | null>(null);
  const events = useAuditEvents(patientId, before);
  const invalid = draft.trim() !== "" && !UUID.test(draft.trim());

  function filter(event: FormEvent) {
    event.preventDefault();
    if (invalid) return;
    setPatientId(draft.trim() || null);
    setBefore(null);
  }

  return (
    <div>
      <PageHeader title={t("audit.title")} />
      <p className="mb-8 text-sm text-muted-foreground">{t("audit.intro")}</p>
      <form
        className="mb-8 flex max-w-3xl flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
        onSubmit={filter}
      >
        <TextField
          label={t("audit.patientFilter")}
          hint={t("audit.patientFilterHint")}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          error={invalid ? t("audit.invalidId") : undefined}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={invalid}>
            {t("audit.filter")}
          </Button>
          {patientId && (
            <Button
              variant="secondary"
              onClick={() => {
                setDraft("");
                setPatientId(null);
                setBefore(null);
              }}
            >
              {t("audit.clear")}
            </Button>
          )}
        </div>
      </form>
      <QueryState query={events} empty={{ isEmpty: (list) => list.length === 0, title: t("audit.empty") }}>
        {(list) => (
          <>
            {/* On a phone each event becomes a short stacked row instead of a squeezed four-column table. */}
            <div className="overflow-hidden rounded-card border border-border bg-card">
              <Table className="max-md:block">
                <TableHeader className="bg-muted max-md:sr-only">
                  <TableRow className="hover:bg-transparent">
                    <TableHead scope="col" className="h-11 px-4 text-muted-foreground">
                      {t("audit.when")}
                    </TableHead>
                    <TableHead scope="col" className="h-11 px-4 text-muted-foreground">
                      {t("audit.who")}
                    </TableHead>
                    <TableHead scope="col" className="h-11 px-4 text-muted-foreground">
                      {t("audit.action")}
                    </TableHead>
                    <TableHead scope="col" className="h-11 px-4 text-muted-foreground">
                      {t("audit.patient")}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="max-md:block">
                  {list.map((e) => (
                    <TableRow key={e.id} className="max-md:flex max-md:flex-col max-md:gap-1 max-md:px-4 max-md:py-3">
                      <TableCell className={CELL + " tabular-nums max-md:text-muted-foreground"}>
                        {formatDate(e.occurred_at)} {formatTime(e.occurred_at)}
                      </TableCell>
                      <TableCell className={CELL + " max-md:font-semibold"}>
                        {e.actor_name || t("audit.unknown")}
                        {e.actor_role && (
                          <span className="font-normal text-muted-foreground">
                            {" "}
                            · {t(`labels.role.${e.actor_role}`)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className={CELL}>
                        <span className="inline-flex flex-wrap items-center gap-2">
                          <code className="font-mono break-all">{e.action}</code>
                          {e.action.endsWith(".denied") && <Badge variant="destructive">{t("audit.denied")}</Badge>}
                        </span>
                      </TableCell>
                      <TableCell className={CELL + " max-md:text-muted-foreground"}>
                        {e.patient_id ? <code className="font-mono break-all">{e.patient_id}</code> : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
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
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
