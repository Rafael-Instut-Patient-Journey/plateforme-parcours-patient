import { useTranslation } from "react-i18next";

import { Badge } from "@/components/ui/badge";

import type { Discipline, Goal } from "../../lib/carePlan";

/** A milestone's care plan: the patient's goals and the disciplines chosen to reach them. */
export function CarePlan({ goals, disciplines }: { goals: Goal[]; disciplines: string[] }) {
  const { t } = useTranslation();
  if (goals.length === 0 && disciplines.length === 0) return null;
  return (
    <dl className="grid grid-cols-1 gap-x-5 gap-y-2 sm:grid-cols-3">
      {goals.length > 0 && (
        <>
          <dt className="text-sm font-medium text-muted-foreground">{t("carePlan.goalsTitle")}</dt>
          <dd className="sm:col-span-2">
            <ul className="flex flex-wrap gap-2">
              {goals.map((goal) => (
                <li key={goal}>
                  <Badge variant="tag">{t(`carePlan.goals.${goal}`)}</Badge>
                </li>
              ))}
            </ul>
          </dd>
        </>
      )}
      {disciplines.length > 0 && (
        <>
          <dt className="text-sm font-medium text-muted-foreground">{t("carePlan.disciplinesTitle")}</dt>
          <dd className="sm:col-span-2">
            <ul className="flex flex-wrap gap-2">
              {disciplines.map((code) => (
                <li key={code}>
                  <Badge variant="tag">{t(`carePlan.disciplines.${code as Discipline}`)}</Badge>
                </li>
              ))}
            </ul>
          </dd>
        </>
      )}
    </dl>
  );
}
