"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";

import { PageHeader } from "../../../components/layout/PageHeader";
import { paths } from "@/lib/paths";

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="rf-narrow">
      <PageHeader title={t("notFound.title")} />
      <p>{t("notFound.text")}</p>
      <Link href={paths.home} className="rf-btn">
        {t("feedback.backHome")}
      </Link>
    </div>
  );
}
