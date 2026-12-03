import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";
import { paths } from "@/lib/paths";

import { useStartScenario, type Scenario, type ScenarioKey } from "../../api/scenarios";
import { spaceFor } from "../../lib/space";
import { Button } from "../forms/Button";

/** The screen each scenario starts on. */
const START_PAGE: Record<ScenarioKey, string> = {
  reception_day: paths.reception.board,
  booking: paths.reception.patients,
  care_pathway: paths.pro.patients,
  practitioner_day: paths.pro.schedule,
  patient_portal: paths.patient.home,
};

/**
 * The test scenarios as cards: each creates its own synthetic data, signs the tester in and
 * opens the right screen. `compact` folds the steps away (on the login page).
 */
export function ScenarioList({ scenarios, compact = false }: { scenarios: Scenario[]; compact?: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const start = useStartScenario();

  return (
    <div className="flex flex-col gap-4">
      {start.isError && (
        <p className="rounded-lg bg-destructive-soft px-4 py-3 text-destructive" role="alert">
          {t("scenarios.error")}
        </p>
      )}
      <div className={compact ? "grid gap-4 md:grid-cols-2 xl:grid-cols-3" : "grid gap-4"}>
        {scenarios.map(({ key, role }) => {
          const title = t(`scenarios.items.${key}.title`);
          const steps = t(`scenarios.items.${key}.steps`, { returnObjects: true });
          const stepList = (
            <ol className="grid list-decimal gap-1 pl-5 text-sm text-muted-foreground">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          );
          return (
            // Each scenario wears the colour of the space the tester will land in.
            <section
              key={key}
              className="flex flex-col items-start gap-3 rounded-card border border-border bg-card p-5"
              data-space={spaceFor(role).key}
              aria-labelledby={`scenario-${key}`}
            >
              <Badge variant="tag">{t(`labels.role.${role}`)}</Badge>
              <h3 id={`scenario-${key}`} className="text-base font-semibold tracking-tight">
                {title}
              </h3>
              <p className="text-sm">{t(`scenarios.items.${key}.intro`)}</p>
              {compact ? (
                <details className="group w-full">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-sm font-semibold text-primary [&::-webkit-details-marker]:hidden">
                    {t("scenarios.steps")}
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  {stepList}
                </details>
              ) : (
                stepList
              )}
              <Button
                // On the login page the sign-in button stays the one solid action.
                variant={compact ? "secondary" : "primary"}
                className={compact ? "mt-auto h-auto min-h-11 w-full py-2 whitespace-normal" : "mt-auto"}
                pending={start.isPending && start.variables === key}
                disabled={start.isPending}
                onClick={() => start.mutate(key, { onSuccess: () => router.push(START_PAGE[key]) })}
              >
                {t("scenarios.start", { title })}
              </Button>
            </section>
          );
        })}
      </div>
    </div>
  );
}
