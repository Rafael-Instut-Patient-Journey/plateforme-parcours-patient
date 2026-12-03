"use client";

import { useTranslation } from "react-i18next";

import { WeekPlanning } from "../../../components/appointments/WeekPlanning";
import { PageHeader } from "../../../components/layout/PageHeader";

export function PlanningPage() {
  const { t } = useTranslation();

  return (
    <div data-layout="full">
      <PageHeader title={t("planning.title")} />
      <p className="mb-6 max-w-3xl text-sm text-muted-foreground">{t("planning.intro")}</p>
      <WeekPlanning />
    </div>
  );
}

// React Router loads a lazy route's component from this export.
