"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useEntryRequests, type EntryRequest, type EntryStatus } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { EntryStatusBadge } from "../../../components/intake/EntryStatusBadge";
import { EntryStatusChanger } from "../../../components/intake/EntryStatusChanger";
import { PageHeader } from "../../../components/layout/PageHeader";
import { Segmented, SegmentedItem } from "@/components/ui/segmented";
import { cn } from "cn";
import { isOpen, nextStep } from "../../../lib/entryRequests";
import { formatDate } from "../../../lib/format";
import { paths } from "@/lib/paths";
import { NewEntryRequestForm } from "./NewEntryRequestForm";

type View = "open" | "closed";

const FIGURES: { status: EntryStatus; label: "received" | "commission" | "hdj" }[] = [
  { status: "received", label: "received" },
  { status: "awaiting_commission", label: "commission" },
  { status: "hdj_planned", label: "hdj" },
];

/**
 * CordiDesk's list of entry requests: every request that reached the coordination secretary,
 * whatever its route, from its arrival to the HDJ where the pathway starts.
 */
export function EntryRequestsPage() {
  const { t } = useTranslation();
  const requests = useEntryRequests();
  const [adding, setAdding] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const [view, setView] = useState<View>("open");

  return (
    <div className="mx-auto flex max-w-6xl flex-col">
      <PageHeader title={t("intake.title")}>
        <Button
          variant={adding ? "secondary" : "primary"}
          aria-expanded={adding}
          onClick={() => {
            setAdding(!adding);
            setSaved(null);
          }}
        >
          {adding ? <X aria-hidden="true" /> : <Plus aria-hidden="true" />}
          {adding ? t("intake.closeForm") : t("intake.new")}
        </Button>
      </PageHeader>
      <p className="-mt-3 mb-6 max-w-2xl text-sm text-muted-foreground">{t("intake.intro")}</p>

      {adding && (
        <section
          aria-labelledby="new-request"
          className="mb-8 flex max-w-3xl flex-col gap-5 rounded-card border border-border-strong bg-card p-5 shadow-card md:p-6"
        >
          <h2 id="new-request" className="text-lg font-semibold tracking-tight">
            {t("intake.form.title")}
          </h2>
          <NewEntryRequestForm
            onSaved={(request) => {
              setAdding(false);
              setView("open");
              setSaved(t("intake.form.saved", { name: request.patient_name }));
            }}
          />
        </section>
      )}
      {saved && (
        <p role="status" className="mb-5 rounded-lg bg-success-soft px-4 py-3 text-sm font-medium text-success">
          {saved}
        </p>
      )}

      <QueryState query={requests}>
        {(list) => {
          const open = list.filter(isOpen);
          const closed = list.filter((r) => !isOpen(r));
          const shown = view === "open" ? open : closed;
          return (
            <div className="flex flex-col gap-5">
              <dl className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-card border border-border bg-card shadow-card">
                {FIGURES.map((figure) => (
                  <div key={figure.status} className="flex flex-col-reverse gap-1 px-4 py-3 md:px-5 md:py-4">
                    <dt className="text-xs font-medium text-muted-foreground md:text-sm">
                      {t(`intake.figures.${figure.label}`)}
                    </dt>
                    <dd className="text-2xl font-semibold tracking-tight tabular-nums md:text-3xl">
                      {String(open.filter((r) => r.status === figure.status).length).padStart(2, "0")}
                    </dd>
                  </div>
                ))}
              </dl>

              <Segmented
                value={view}
                onValueChange={(value) => setView(value as View)}
                aria-label={t("intake.view.label")}
              >
                <SegmentedItem value="open">
                  {t("intake.view.open")} <span className="tabular-nums">{open.length}</span>
                </SegmentedItem>
                <SegmentedItem value="closed">
                  {t("intake.view.closed")} <span className="tabular-nums">{closed.length}</span>
                </SegmentedItem>
              </Segmented>

              {shown.length === 0 ? (
                <div className="flex flex-col gap-1 rounded-card border border-border bg-card px-5 py-8 text-center shadow-card">
                  <p className="font-medium">{view === "open" ? t("intake.empty") : t("intake.emptyClosed")}</p>
                  {view === "open" && <p className="text-sm text-muted-foreground">{t("intake.emptyHint")}</p>}
                </div>
              ) : (
                <RequestTable requests={shown} />
              )}
            </div>
          );
        }}
      </QueryState>
    </div>
  );
}

const COLUMNS = "lg:grid lg:grid-cols-12 lg:items-center lg:gap-4";

function RequestTable({ requests }: { requests: EntryRequest[] }) {
  const { t } = useTranslation();
  return (
    <div className="overflow-hidden rounded-card border border-border bg-card shadow-card">
      <div
        className="hidden min-h-11 items-center gap-4 border-b border-border bg-muted/60 px-5 text-xs font-medium text-muted-foreground lg:flex"
        aria-hidden="true"
      >
        <span className={cn(COLUMNS, "flex-1")}>
          <span className="col-span-3">{t("intake.columns.patient")}</span>
          <span className="col-span-2">{t("intake.columns.route")}</span>
          <span className="col-span-2">{t("intake.columns.received")}</span>
          <span className="col-span-3">{t("intake.columns.status")}</span>
          <span className="col-span-2">{t("intake.columns.next")}</span>
        </span>
        <span className="w-36 shrink-0" />
      </div>
      <ul className="divide-y divide-border">
        {requests.map((request) => (
          <RequestRow key={request.id} request={request} />
        ))}
      </ul>
    </div>
  );
}

/** One request: who, its route, when it arrived, where it stands and what comes next. */
function RequestRow({ request }: { request: EntryRequest }) {
  const { t } = useTranslation();
  const [moving, setMoving] = useState(false);
  const canMove = request.next_statuses.length > 0;
  const formId = `move-${request.id}`;

  return (
    <li className="flex flex-col gap-3 px-4 py-4 md:px-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4">
        <div className={cn(COLUMNS, "flex min-w-0 flex-1 flex-col gap-1.5")}>
          <div className="flex min-w-0 flex-col gap-0.5 lg:col-span-3">
            <span className="flex flex-wrap items-center gap-2">
              <Link
                className="rounded-sm font-semibold text-foreground decoration-primary underline-offset-4 wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                href={paths.reception.patient(request.patient_id)}
              >
                {request.patient_name}
              </Link>
              <span className="lg:hidden">
                <EntryStatusBadge status={request.status} />
              </span>
            </span>
            {request.referring_doctor && (
              <span className="text-sm text-muted-foreground wrap-anywhere">
                {t("intake.referredBy", { name: request.referring_doctor })}
              </span>
            )}
            {request.note && <span className="text-sm wrap-anywhere">{request.note}</span>}
          </div>
          <span className="text-sm lg:col-span-2">
            <span className="sr-only">{t("intake.columns.route")} : </span>
            {t(`intake.route.${request.route}`)}
            <span className="text-muted-foreground lg:hidden">
              {" · "}
              {t("intake.receivedOn", { date: formatDate(request.received_on) })}
            </span>
          </span>
          <span className="hidden text-sm tabular-nums lg:col-span-2 lg:block">
            <span className="sr-only">{t("intake.columns.received")} : </span>
            {formatDate(request.received_on)}
          </span>
          <span className="hidden lg:col-span-3 lg:block">
            <EntryStatusBadge status={request.status} />
          </span>
          <span className="text-sm font-medium lg:col-span-2">
            <span className="sr-only">{t("intake.columns.next")} : </span>
            {nextStep(request)}
          </span>
        </div>
        <div className="shrink-0 lg:w-36">
          {canMove && (
            <Button
              variant="secondary"
              className="w-full"
              aria-label={t("intake.advanceFor", { name: request.patient_name })}
              aria-expanded={moving}
              aria-controls={moving ? formId : undefined}
              onClick={() => setMoving(!moving)}
            >
              {t("intake.advance")}
            </Button>
          )}
        </div>
      </div>
      {moving && (
        <div id={formId}>
          <EntryStatusChanger
            request={request}
            onDone={() => setMoving(false)}
            startedHint={t("intake.startedHintReception")}
          />
        </div>
      )}
    </li>
  );
}
