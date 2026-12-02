"use client";

import { useTranslation } from "react-i18next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";

import { PageHeader } from "../../../components/layout/PageHeader";
import { paths } from "@/lib/paths";

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="max-w-2xl">
      <PageHeader title={t("notFound.title")} />
      <p className="mb-5 leading-relaxed">{t("notFound.text")}</p>
      <Link href={paths.home} className={cn(buttonVariants())}>
        {t("feedback.backHome")}
      </Link>
    </div>
  );
}
