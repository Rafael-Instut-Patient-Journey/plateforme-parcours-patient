import { CircleAlert, Inbox, Lock } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

import { Button } from "../forms/Button";

/** Placeholder lines shaped like content. Shown only after a short delay, so fast loads don't flash. */
export function LoadingState({ lines = 3, delayMs = 250 }: { lines?: number; delayMs?: number }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delayMs);
    return () => clearTimeout(timer);
  }, [delayMs]);

  return (
    <div className="flex flex-col gap-3 py-2" role="status" aria-label={t("feedback.loading")}>
      {visible &&
        Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={i === lines - 1 ? "h-4 w-2/3" : "h-4"} />)}
    </div>
  );
}

/** Nothing to show yet: a sentence and, when there is one, the next step. Never looks like an error. */
export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Empty>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Inbox aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
      </EmptyHeader>
      {children && <EmptyContent>{children}</EmptyContent>}
    </Empty>
  );
}

type ErrorStateProps = {
  onRetry?: () => void;
  /** True while the retry is running: the button shows it and can't be pressed twice. */
  retrying?: boolean;
  title?: string;
  hint?: string;
  /** "neutral" when nothing the person did went wrong and nothing is lost, e.g. the space not opening. */
  tone?: "destructive" | "neutral";
};

/**
 * Says that something failed, without guessing why (the cause is unknown here), and offers to
 * try again.
 */
export function ErrorState({ onRetry, retrying = false, title, hint, tone = "destructive" }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <Alert variant={tone === "neutral" ? "default" : "destructive"} role="alert">
      <CircleAlert aria-hidden="true" />
      <AlertTitle>{title ?? t("feedback.errorTitle")}</AlertTitle>
      <AlertDescription>
        <p>{hint ?? t("feedback.errorHint")}</p>
        {onRetry && (
          <Button variant="secondary" className="mt-2" pending={retrying} onClick={onRetry}>
            {t("common.retry")}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function NotAllowedState() {
  const { t } = useTranslation();
  return (
    <Alert role="alert">
      <Lock aria-hidden="true" />
      <AlertTitle>{t("feedback.notAllowedTitle")}</AlertTitle>
      <AlertDescription>{t("feedback.notAllowedHint")}</AlertDescription>
    </Alert>
  );
}
