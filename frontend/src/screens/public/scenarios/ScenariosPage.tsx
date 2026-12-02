"use client";

import { useTranslation } from "react-i18next";
import { useRouter } from "next/navigation";

import { Badge } from "@/components/ui/badge";

import { useScenarios, useStartScenario, type ScenarioKey } from "../../../api/scenarios";
import { paths } from "@/lib/paths";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { spaceFor } from "../../../lib/space";

/** The screen each scenario starts on. */
const START_PAGE: Record<ScenarioKey, string> = {
  reception_day: paths.reception.board,
  booking: paths.reception.patients,
  care_pathway: paths.pro.patients,
  practitioner_day: paths.pro.schedule,
  patient_portal: paths.patient.home,
};

export function ScenariosPage() {
  const { t } = useTranslation();
  const router = useRouter();
  const scenarios = useScenarios();
  const start = useStartScenario();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t("scenarios.title")} />

      <p className="mb-6 text-lg leading-relaxed text-muted-foreground">{t("scenarios.intro")}</p>

      {start.isError && (
        <p className="mb-5 rounded-lg bg-destructive-soft px-4 py-3 text-destructive" role="alert">
          {t("scenarios.error")}
        </p>
      )}

      <QueryState query={scenarios} empty={{ isEmpty: (list) => list.length === 0, title: t("scenarios.empty") }}>
        {(list) => (
          <div className="grid gap-4">
            {list.map(({ key, role }) => (
              // Each scenario wears the colour of the space the tester will land in.
              <section
                key={key}
                className="flex flex-col items-start gap-4 rounded-card border border-border bg-card p-5 md:p-6"
                data-space={spaceFor(role).key}
                aria-labelledby={`scenario-${key}`}
              >
                <h2 id={`scenario-${key}`} className="text-lg font-semibold tracking-tight">
                  {t(`scenarios.items.${key}.title`)}
                </h2>
                <Badge variant="tag">{t(`labels.role.${role}`)}</Badge>
                <p>{t(`scenarios.items.${key}.intro`)}</p>
                <ol className="grid list-decimal gap-1 pl-5 text-muted-foreground">
                  {t(`scenarios.items.${key}.steps`, { returnObjects: true }).map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
                <Button
                  pending={start.isPending && start.variables === key}
                  disabled={start.isPending}
                  onClick={() => start.mutate(key, { onSuccess: () => router.push(START_PAGE[key]) })}
                >
                  {t("scenarios.start", { title: t(`scenarios.items.${key}.title`) })}
                </Button>
              </section>
            ))}
          </div>
        )}
      </QueryState>
    </div>
  );
}
