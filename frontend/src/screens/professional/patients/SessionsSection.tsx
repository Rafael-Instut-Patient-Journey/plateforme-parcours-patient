import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";

import { useMe } from "../../../api/identity_access";
import { usePatientSessions, useRateSessionAsPractitioner, type Session } from "../../../api/questionnaires";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { LevelChoice } from "../../../components/forms/LevelChoice";
import { TextField } from "../../../components/forms/TextField";
import { FieldError } from "@/components/ui/field";
import { formatDate, formatNumber } from "../../../lib/format";
import { levelLabel, levelLabels } from "../../../lib/sessionLevels";

const DT = "text-sm font-medium text-muted-foreground";
const DD = "font-semibold";

function PractitionerRatingForm({ session, onDone }: { session: Session; onDone: () => void }) {
  const { t } = useTranslation();
  const rate = useRateSessionAsPractitioner();
  const [coping, setCoping] = useState<number | null>(session.coping);
  const [mets, setMets] = useState(session.intensity_mets?.toString() ?? "");
  const metsValue = mets.trim() === "" ? null : Number(mets.replace(",", "."));
  const metsInvalid = metsValue !== null && (Number.isNaN(metsValue) || metsValue < 0.5 || metsValue > 25);

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (coping === null || metsInvalid) return;
        rate.mutate(
          { appointmentId: session.appointment_id, coping, intensity_mets: metsValue },
          { onSuccess: onDone },
        );
      }}
    >
      <LevelChoice
        legend={t("sessions.copingQuestion")}
        labels={levelLabels("coping")}
        value={coping}
        onChange={setCoping}
      />
      <TextField
        label={t("sessions.metsLabel")}
        hint={t("sessions.metsHint")}
        inputMode="decimal"
        value={mets}
        onChange={(event) => setMets(event.target.value)}
        error={metsInvalid ? t("sessions.metsError") : undefined}
      />
      {rate.isError && <FieldError>{t("sessions.rateError")}</FieldError>}
      <div>
        <Button type="submit" pending={rate.isPending} disabled={coping === null || metsInvalid}>
          {t("sessions.save")}
        </Button>
      </div>
    </form>
  );
}

/** Finished sessions with the patient's and the practitioner's ratings side by side. */
export function SessionsSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const me = useMe().data;
  const sessions = usePatientSessions(patientId);
  const [editing, setEditing] = useState<string | null>(null);
  // The address's fragment names the session to open on (links from notifications).
  const hash = typeof window === "undefined" ? "" : window.location.hash;
  useEffect(() => {
    if (!hash.startsWith("#session-") || !sessions.data) return;
    const session = sessions.data.find((item) => hash === `#session-${encodeURIComponent(item.appointment_id)}`);
    const target = session
      ? document.getElementById(`session-${session.appointment_id}`)
      : document.getElementById("sessions-title");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: "start" });
  }, [hash, sessions.data]);

  return (
    <section
      className="flex min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-5 shadow-card md:p-6"
      aria-labelledby="sessions-title"
    >
      <h2 id="sessions-title" tabIndex={-1} className="text-lg font-semibold tracking-tight">
        {t("sessions.title")}
      </h2>
      <QueryState query={sessions} empty={{ isEmpty: (list) => list.length === 0, title: t("sessions.empty") }}>
        {(list) => (
          <ul className="divide-y divide-border">
            {list.map((session) => {
              const mine = me?.id === session.professional_id;
              return (
                <li
                  key={session.appointment_id}
                  id={`session-${session.appointment_id}`}
                  tabIndex={-1}
                  className="flex scroll-mt-24 flex-col gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <p>
                    <strong>{formatDate(session.starts_at)}</strong> · {session.professional_name}
                  </p>
                  <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <dt className={DT}>{t("sessions.patientDifficulty")}</dt>
                      <dd className={DD}>{levelLabel("difficulty", session.patient_difficulty)}</dd>
                    </div>
                    <div>
                      <dt className={DT}>{t("sessions.patientSatisfaction")}</dt>
                      <dd className={DD}>{levelLabel("satisfaction", session.patient_satisfaction)}</dd>
                    </div>
                    <div>
                      <dt className={DT}>{t("sessions.coping")}</dt>
                      <dd className={DD}>{levelLabel("coping", session.coping)}</dd>
                    </div>
                    <div>
                      <dt className={DT}>{t("sessions.mets")}</dt>
                      <dd className={DD}>
                        {session.intensity_mets === null ? "—" : formatNumber(session.intensity_mets)}
                      </dd>
                    </div>
                  </dl>
                  {mine &&
                    (editing === session.appointment_id ? (
                      <PractitionerRatingForm session={session} onDone={() => setEditing(null)} />
                    ) : (
                      <div>
                        <Button variant="secondary" onClick={() => setEditing(session.appointment_id)}>
                          {session.coping === null
                            ? t("sessions.rate", { date: formatDate(session.starts_at) })
                            : t("sessions.edit", { date: formatDate(session.starts_at) })}
                        </Button>
                      </div>
                    ))}
                </li>
              );
            })}
          </ul>
        )}
      </QueryState>
    </section>
  );
}
