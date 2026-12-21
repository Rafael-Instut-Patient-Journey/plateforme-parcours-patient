"use client";

import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { useCallAttempts } from "../../../api/reception";
import { QueryState } from "../../../components/feedback/QueryState";
import { ActionSection } from "../../../components/layout/ActionSection";
import { CallHistory, CallLogForm, LastCallLine } from "../call_backs/CallAttempts";

/** The phone follow-up with a patient: every call reception or the care team logged, and
 * logging a new one (for example when a patient on the call-back list rings back). */
export function CallsSection({ patientId, patientName }: { patientId: string; patientName: string }) {
  const { t } = useTranslation();
  const calls = useCallAttempts(patientId);

  return (
    <ActionSection
      id="calls-title"
      title={t("calls.title")}
      summary={calls.data && <LastCallLine attempts={calls.data} />}
      action={t("calls.log")}
      form={() => <CallLogForm patientId={patientId} patientName={patientName} />}
    >
      <QueryState query={calls}>
        {(attempts) =>
          attempts.length > 0 && (
            <details className="group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-md text-sm font-semibold [&::-webkit-details-marker]:hidden">
                {t("calls.history")}
                <ChevronDown
                  className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="pt-2">
                <CallHistory attempts={attempts} />
              </div>
            </details>
          )
        }
      </QueryState>
    </ActionSection>
  );
}
