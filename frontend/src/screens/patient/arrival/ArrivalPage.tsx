"use client";

import { CircleCheck } from "lucide-react";
import { useParams } from "next/navigation";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { ApiError } from "../../../api/core/client";
import { useReportMyArrival } from "../../../api/reception";
import { Button } from "../../../components/forms/Button";
import { PageHeader } from "../../../components/layout/PageHeader";
import { buttonVariants } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { formatTime } from "../../../lib/format";
import { paths } from "@/lib/paths";

/**
 * Where the QR code at the entrance leads. The patient taps once to say they're here; nothing
 * is sent on opening the page, so an old link opened at home does nothing by itself.
 */
export function ArrivalPage() {
  const { t } = useTranslation();
  const { code = "" } = useParams<{ code: string }>();
  const report = useReportMyArrival();

  if (report.data) {
    const arrival = report.data;
    return (
      <div className="mx-auto flex max-w-xl flex-col items-start gap-5">
        <CircleCheck className="text-success" size={44} strokeWidth={1.5} aria-hidden="true" />
        <h1 className="text-3xl leading-tight font-semibold tracking-tight" role="status">
          {t("arrival.done")}
        </h1>
        <p className="text-lg leading-relaxed">
          {t("arrival.appointment", {
            time: formatTime(arrival.starts_at),
            name: arrival.professional_name,
          })}
        </p>
        <p className="text-lg leading-relaxed text-muted-foreground">{t("arrival.doneHint")}</p>
        <Link href={paths.patient.appointments} className={buttonVariants({ variant: "outline", size: "lg" })}>
          {t("arrival.seeAppointments")}
        </Link>
      </div>
    );
  }

  const status = report.error instanceof ApiError ? report.error.status : undefined;
  const error =
    status === 409
      ? t("arrival.oldCode")
      : status === 404
        ? t("arrival.nothingToday")
        : report.isError
          ? t("arrival.failed")
          : undefined;

  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-5">
      <PageHeader title={t("arrival.title")} />
      <p className="-mt-2 text-lg leading-relaxed text-muted-foreground">{t("arrival.intro")}</p>
      {error && (
        <FieldError role="alert" className="text-base">
          {error}
        </FieldError>
      )}
      <Button size="lg" className="w-full sm:w-auto" pending={report.isPending} onClick={() => report.mutate(code)}>
        {t("arrival.submit")}
      </Button>
    </div>
  );
}
