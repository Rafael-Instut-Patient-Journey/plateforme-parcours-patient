import { CircleAlert } from "lucide-react";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { buttonVariants } from "@/components/ui/button";
import { paths } from "@/lib/paths";

import { Button } from "../forms/Button";

/** Shown instead of a page when something unexpected breaks: a way out, never a stack trace. */
export function RouteError() {
  const { t } = useTranslation();
  return (
    <div className="max-w-2xl">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight md:text-3xl">{t("feedback.routeErrorTitle")}</h1>
      <Alert variant="destructive" role="alert">
        <CircleAlert aria-hidden="true" />
        <AlertDescription className="flex flex-col items-start gap-3">
          <p>{t("feedback.routeErrorText")}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => window.location.reload()}>{t("feedback.reload")}</Button>
            <a className={cn(buttonVariants({ variant: "outline" }))} href={paths.home}>
              {t("feedback.backHome")}
            </a>
          </div>
        </AlertDescription>
      </Alert>
    </div>
  );
}
