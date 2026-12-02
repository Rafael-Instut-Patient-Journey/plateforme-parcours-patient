"use client";

import { useTranslation } from "react-i18next";

import { useScenarios } from "../../../api/scenarios";
import { ScenarioList } from "../../../components/demo/ScenarioList";
import { QueryState } from "../../../components/feedback/QueryState";
import { PageHeader } from "../../../components/layout/PageHeader";

/** The test scenarios on a page of their own (they are also on the login page). */
export function ScenariosPage() {
  const { t } = useTranslation();
  const scenarios = useScenarios();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("scenarios.title")} />
      <p className="mb-6 text-lg leading-relaxed text-muted-foreground">{t("scenarios.intro")}</p>
      <QueryState query={scenarios} empty={{ isEmpty: (list) => list.length === 0, title: t("scenarios.empty") }}>
        {(list) => <ScenarioList scenarios={list} />}
      </QueryState>
    </div>
  );
}
