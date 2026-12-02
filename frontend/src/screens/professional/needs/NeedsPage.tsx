"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useOpenNeeds, useResolveNeed } from "../../../api/pathways";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { formatDate } from "../../../lib/format";
import { PageHeader } from "../../../components/layout/PageHeader";
import { paths } from "@/lib/paths";

export function NeedsPage() {
  const { t } = useTranslation();
  const needs = useOpenNeeds();
  const resolve = useResolveNeed();

  return (
    <div className="max-w-2xl">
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
          <ul className="divide-y divide-border">
            {list.map((need) => (
              <li key={need.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p>
                    <Link
                      className="inline-flex min-h-11 items-center font-semibold underline decoration-primary underline-offset-4"
                      href={paths.pro.patient(need.patient_id)}
                    >
                      {need.patient_name}
                    </Link>{" "}
                    <span className="text-sm text-muted-foreground">
                      {t("needs.raisedBy", { name: need.raised_by_name, date: formatDate(need.raised_at) })}
                    </span>
                  </p>
                  <p className="wrap-anywhere">{need.note}</p>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => resolve.mutate(need.id)}
                  pending={resolve.isPending && resolve.variables === need.id}
                >
                  {t("needs.resolve")}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
