"use client";

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useEntryRequests, type EntryRequest, type EntryStatus } from "../../../api/patients";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { EntryStatusBadge } from "../../../components/intake/EntryStatusBadge";
import { EntryStatusChanger } from "../../../components/intake/EntryStatusChanger";
import { cn } from "cn";
import { isOpen, nextStep } from "../../../lib/entryRequests";
import { formatDate } from "../../../lib/format";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { paths } from "@/lib/paths";

const GROUPS = ["received", "awaiting_commission", "hdj_planned"] as const satisfies readonly EntryStatus[];

/**
 * The coordinator's view of entry requests: the same administrative requests reception records,
 * grouped by where they stand, so the next HDJ and the requests waiting on a decision are read
 * at a glance. Coordinators can move them on; clinical data stays in the patient's file.
 */
export function CoordinatorEntryRequestsPage() {
  const { t } = useTranslation();
  const requests = useEntryRequests();
  usePageTitle(t("intake.title"));

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl leading-tight font-semibold tracking-tight md:text-4xl">{t("intake.title")}</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">{t("intake.coordinatorIntro")}</p>
      </header>
      <QueryState query={requests}>
        {(list) => {
          const open = list.filter(isOpen);
          const closed = list.filter((r) => !isOpen(r));
          return (
            <>
              <dl className="grid grid-cols-3 border-y border-border">
                {GROUPS.map((status) => (
                  <div
                    key={status}
                    className="flex min-w-0 flex-col-reverse gap-2 py-4 not-first:border-l not-first:border-border not-first:pl-4 md:not-first:pl-6"
                  >
                    <dt className="text-sm text-muted-foreground">{t(`intake.groups.${status}`)}</dt>
                    <dd className="text-4xl leading-none font-normal tracking-tight tabular-nums md:text-5xl">
                      {open.filter((r) => r.status === status).length}
                    </dd>
                  </div>
                ))}
              </dl>
              {open.length === 0 && <p className="text-sm text-muted-foreground">{t("intake.coordinatorEmpty")}</p>}
              {GROUPS.map((status) => {
                const items = open.filter((r) => r.status === status);
                if (items.length === 0) return null;
                // The next HDJ first; the others by arrival, oldest first.
                const sorted =
                  status === "hdj_planned"
                    ? [...items].sort((a, b) => (a.hdj_date ?? "").localeCompare(b.hdj_date ?? ""))
                    : items;
                return <Group key={status} title={t(`intake.groups.${status}`)} items={sorted} />;
              })}
              {closed.length > 0 && <Group title={t("intake.groups.closed")} items={closed} quiet />}
            </>
          );
        }}
      </QueryState>
    </div>
  );
}

function Group({ title, items, quiet = false }: { title: string; items: EntryRequest[]; quiet?: boolean }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-2">
      <h2
        id={id}
        className={cn(
          "flex items-baseline gap-2 text-base font-semibold tracking-tight",
          quiet && "text-muted-foreground",
        )}
      >
        {title}
        <span className="text-sm font-normal text-muted-foreground tabular-nums">{items.length}</span>
      </h2>
      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {items.map((request) => (
          <Row key={request.id} request={request} />
        ))}
      </ul>
    </section>
  );
}

function Row({ request }: { request: EntryRequest }) {
  const { t } = useTranslation();
  const [moving, setMoving] = useState(false);
  const formId = `move-${request.id}`;

  return (
    <li className="flex flex-col gap-3 py-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold wrap-anywhere">{request.patient_name}</span>
            {!isOpen(request) && <EntryStatusBadge status={request.status} />}
          </span>
          <span className="text-sm wrap-anywhere">
            {t(`intake.route.${request.route}`)}
            {request.referring_doctor && <span className="text-muted-foreground"> · {request.referring_doctor}</span>}
            <span className="text-muted-foreground">
              {" · "}
              {t("intake.receivedOn", { date: formatDate(request.received_on) })}
            </span>
          </span>
          {request.note && <span className="text-sm text-muted-foreground wrap-anywhere">{request.note}</span>}
        </div>
        {isOpen(request) && (
          <span className="text-sm font-medium sm:w-48 sm:shrink-0">
            <span className="sr-only">{t("intake.columns.next")} : </span>
            {nextStep(request)}
          </span>
        )}
        {request.next_statuses.length > 0 && (
          <Button
            variant="secondary"
            className="shrink-0 max-sm:w-full"
            aria-label={t("intake.advanceFor", { name: request.patient_name })}
            aria-expanded={moving}
            aria-controls={moving ? formId : undefined}
            onClick={() => setMoving(!moving)}
          >
            {t("intake.advance")}
          </Button>
        )}
      </div>
      {moving && (
        <div id={formId}>
          <EntryStatusChanger
            request={request}
            onDone={() => setMoving(false)}
            startedHint={
              <>
                {t("intake.startedHint")}{" "}
                <Link
                  className="font-medium text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                  href={paths.pro.patient(request.patient_id)}
                >
                  {t("intake.openFile", { name: request.patient_name })}
                </Link>
              </>
            }
          />
        </div>
      )}
    </li>
  );
}
