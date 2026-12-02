"use client";

import { useTranslation } from "react-i18next";

import { WeekPlanning } from "../../../components/appointments/WeekPlanning";
import { PageHeader } from "../../../components/layout/PageHeader";

export function ReceptionPlanningPage() {
  const { t } = useTranslation();

  return (
    // Full width: the shell widens its main area for this marker, so the week has room for every practitioner.
    <div data-layout="full" className="w-full min-w-0">
      <PageHeader title={t("planning.title")} />
      <p className="mb-8 text-sm text-muted-foreground">{t("planning.intro")}</p>
      <WeekPlanning />
    </div>
  );
}

// React Router loads a lazy route's component from this export.
