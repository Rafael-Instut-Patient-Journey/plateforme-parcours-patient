"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useOpenNeeds, useResolveNeed } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { formatDate } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { paths } from "@/lib/paths";

/** Needs practitioners flagged on the coordinator's pathways: who, what they asked, and handling it. */
export function NeedsPage() {
  const { t } = useTranslation();
  const needs = useOpenNeeds();
  const resolve = useResolveNeed();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("needs.title")} />
      <QueryState
        query={needs}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("needs.empty"),
          children: <p>{t("needs.emptyHint")}</p>,
        }}
      >
        {(list) => (
          <div className="max-w-4xl">
            <p className="mb-3 text-sm text-muted-foreground">{t("needs.count", { count: list.length })}</p>
            <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              {list.map((need) => (
                <li
                  key={need.id}
                  className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 md:px-5"
                >
                  <article className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <h2 className="text-base">
                      <Link
                        className="font-semibold text-foreground underline decoration-border-strong underline-offset-4 hover:decoration-foreground"
                        href={paths.pro.patient(need.patient_id)}
                      >
                        {need.patient_name}
                      </Link>
                    </h2>
                    <p className="leading-relaxed wrap-anywhere">{need.note}</p>
                    <p className="text-sm text-muted-foreground">
                      {t("needs.raisedBy", { name: need.raised_by_name, date: formatDate(need.raised_at) })}
                    </p>
                  </article>
                  <Button
                    variant="secondary"
                    className="shrink-0 max-sm:w-full"
                    onClick={() => resolve.mutate(need.id)}
                    pending={resolve.isPending && resolve.variables === need.id}
                  >
                    {t("needs.resolve")}{" "}
                    <span className="sr-only">{t("needs.resolveFor", { name: need.patient_name })}</span>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
