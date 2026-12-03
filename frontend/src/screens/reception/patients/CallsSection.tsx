"use client";

import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { useCallAttempts } from "../../../api/reception";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { CallHistory, CallLogForm } from "../call_backs/CallAttempts";

/** The phone follow-up with a patient: every call reception or the care team logged, and
 * logging a new one (for example when a patient on the call-back list rings back). */
export function CallsSection({ patientId, patientName }: { patientId: string; patientName: string }) {
  const { t } = useTranslation();
  const calls = useCallAttempts(patientId);
  const [logging, setLogging] = useState(false);
  const titleId = useId();
  const formId = useId();

  return (
    <section
      className="flex flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      aria-labelledby={titleId}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={titleId} className="text-lg font-semibold tracking-tight">
          {t("calls.title")}
        </h2>
        <Button
          variant="secondary"
          aria-expanded={logging}
          aria-controls={formId}
          onClick={() => setLogging((value) => !value)}
        >
          {logging ? t("calls.hide") : t("calls.log")}
        </Button>
      </div>
      {logging && (
        <div id={formId} className="rounded-lg bg-muted/50 p-4">
          <CallLogForm patientId={patientId} patientName={patientName} />
        </div>
      )}
      <QueryState query={calls}>{(attempts) => <CallHistory attempts={attempts} />}</QueryState>
    </section>
  );
}
