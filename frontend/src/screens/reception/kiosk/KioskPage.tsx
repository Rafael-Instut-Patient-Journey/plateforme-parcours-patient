"use client";

import { ScanLine, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { useArrivalCode } from "../../../api/reception";
import { QueryState } from "../../../components/feedback/QueryState";
import { CordiMark } from "../../../components/layout/CordiMark";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "cn";
import { usePageTitle } from "../../../lib/hooks/usePageTitle";
import { paths } from "@/lib/paths";
import { QrCode } from "./QrCode";

/**
 * The tablet at the entrance: a QR code patients scan with their own phone to say they've
 * arrived. It covers the whole screen, so a patient sees nothing of reception's work. The code
 * changes every day; reception still confirms each arrival on the board.
 */
export function KioskPage() {
  const { t } = useTranslation();
  const code = useArrivalCode();
  usePageTitle(t("kiosk.title"));

  return (
    <div className="fixed inset-0 z-40 flex flex-col overflow-y-auto bg-background">
      <div className="flex items-center justify-between gap-4 px-5 py-4 md:px-8">
        <span className="inline-flex items-center gap-2.5 text-xl font-bold tracking-tight">
          <CordiMark className="size-8" />
          Cordi
        </span>
        {/* Small and to the side: for reception, who set the tablet up, not for patients. */}
        <Link
          href={paths.reception.board}
          className={cn(buttonVariants({ variant: "ghost" }), "text-muted-foreground")}
        >
          <X aria-hidden="true" />
          {t("kiosk.exit")}
        </Link>
      </div>
      <main className="flex flex-1 flex-col items-center justify-center gap-8 px-6 pb-12 text-center">
        <div className="flex max-w-xl flex-col items-center gap-3">
          <h1 className="text-4xl leading-tight font-semibold tracking-tight md:text-5xl">{t("kiosk.welcome")}</h1>
          <p className="text-xl leading-relaxed text-muted-foreground">{t("kiosk.instructions")}</p>
        </div>
        <QueryState query={code}>
          {({ code: today }) => (
            <div className="rounded-card border border-border bg-card p-5 shadow-card md:p-7">
              <QrCode
                value={`${window.location.origin}${paths.patient.arrival(today)}`}
                label={t("kiosk.qrLabel")}
                className="size-64 md:size-80"
              />
            </div>
          )}
        </QueryState>
        <div className="flex max-w-xl flex-col items-center gap-2 text-lg text-muted-foreground">
          <p className="inline-flex items-center gap-2">
            <ScanLine className="text-primary" size={22} strokeWidth={1.75} aria-hidden="true" />
            {t("kiosk.howTo")}
          </p>
          <p>{t("kiosk.noPhone")}</p>
        </div>
      </main>
    </div>
  );
}
