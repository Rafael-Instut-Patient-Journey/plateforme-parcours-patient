import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { FieldError } from "@/components/ui/field";
import { paths } from "@/lib/paths";

import { usePatientConcertations, useProposePatient, useWithdrawItem } from "../../../api/pathways";
import type { Schemas } from "../../../api/core/client";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { ConfirmButton } from "../../../components/forms/ConfirmButton";
import { SelectField } from "../../../components/forms/SelectField";
import { TextArea } from "../../../components/forms/TextArea";
import { formatDate } from "../../../lib/format";

type MeetingRef = Schemas["MeetingRef"];

/** "2026-12-10" read as a calendar day, whatever the browser's time zone. */
const day = (value: string) => formatDate(`${value}T12:00:00Z`);

/** A member of the care team puts the file on an upcoming meeting's agenda, with why. */
function ProposeForm({
  patientId,
  meetings,
  onDone,
  onCancel,
}: {
  patientId: string;
  meetings: MeetingRef[];
  onDone: (meeting: MeetingRef) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const propose = useProposePatient();
  const [meetingId, setMeetingId] = useState(meetings[0].id);
  const [reason, setReason] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const meeting = meetings.find((m) => m.id === meetingId) ?? meetings[0];
    propose.mutate(
      { meetingId: meeting.id, patient_id: patientId, reason: reason.trim() },
      { onSuccess: () => onDone(meeting) },
    );
  }

  return (
    <form className="flex flex-col gap-5" onSubmit={submit}>
      <SelectField
        label={t("concertation.section.meeting")}
        value={meetingId}
        onChange={(event) => setMeetingId(event.target.value)}
      >
        {meetings.map((meeting) => (
          <option key={meeting.id} value={meeting.id}>
            {t("concertation.section.meetingOption", {
              kind: t(`concertation.kind.${meeting.kind}`),
              date: day(meeting.meeting_on),
            })}
          </option>
        ))}
      </SelectField>
      <TextArea
        label={t("concertation.section.reasonLabel")}
        hint={t("concertation.section.reasonHint")}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        required
        maxLength={500}
        rows={3}
      />
      {propose.isError && <FieldError>{t("concertation.section.failed")}</FieldError>}
      <div className="flex flex-wrap gap-2 max-sm:*:flex-1">
        <Button type="submit" pending={propose.isPending} disabled={reason.trim() === ""}>
          {t("concertation.section.submit")}
        </Button>
        <Button variant="quiet" onClick={onCancel} disabled={propose.isPending}>
          {t("common.cancel")}
        </Button>
      </div>
    </form>
  );
}

/** Each time the file went to a coordination meeting or RCT: when, why, and what was decided. */
export function ConcertationSection({ patientId }: { patientId: string }) {
  const { t } = useTranslation();
  const concertations = usePatientConcertations(patientId);
  const withdraw = useWithdrawItem();
  const [proposing, setProposing] = useState(false);
  const [added, setAdded] = useState<string | null>(null);

  return (
    <section className="mb-8 flex min-w-0 flex-col gap-4" aria-labelledby="concertation-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="concertation-title" tabIndex={-1} className="text-lg font-semibold tracking-tight">
          {t("concertation.section.title")}
        </h2>
        <Link
          className="inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground underline decoration-border-strong underline-offset-4 hover:text-foreground"
          href={paths.pro.concertation}
        >
          {t("concertation.section.seeAll")}
        </Link>
      </div>
      <QueryState query={concertations}>
        {({ items, upcoming }) => {
          const already = new Set(items.filter((i) => i.meeting_status === "planned").map((i) => i.meeting_id));
          const open = upcoming.filter((meeting) => !already.has(meeting.id));
          return (
            <>
              {items.length === 0 ? (
                <p className="text-muted-foreground">{t("concertation.section.empty")}</p>
              ) : (
                <ul className="divide-y divide-border">
                  {items.map((item) => (
                    <li key={item.id} className="flex flex-col gap-2 py-4 first:pt-0">
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <strong className="tabular-nums">{day(item.meeting_on)}</strong>
                        {/* The short label ("RCT") carries its full name as the abbreviation title. */}
                        <abbr className="no-underline" title={t(`concertation.kind.${item.meeting_kind}`)}>
                          {t(`concertation.kindShort.${item.meeting_kind}`)}
                        </abbr>
                        <Badge variant={item.meeting_status === "held" ? "neutral" : "info"}>
                          {item.meeting_status === "held"
                            ? t("concertation.statusHeld")
                            : t("concertation.statusPlanned")}
                        </Badge>
                      </p>
                      <p className="leading-relaxed wrap-anywhere">{item.reason}</p>
                      <p className="text-sm text-muted-foreground">
                        {t("concertation.proposedBy", {
                          name: item.proposed_by_name,
                          date: formatDate(item.proposed_at),
                        })}
                      </p>
                      {item.outcome !== null && (
                        <div className="flex flex-col gap-1 border-l-2 border-foreground pl-3">
                          <p className="text-sm font-semibold">{t("concertation.decision")}</p>
                          <p className="leading-relaxed wrap-anywhere whitespace-pre-line">{item.outcome}</p>
                        </div>
                      )}
                      {item.outcome === null && item.meeting_status === "held" && (
                        <p className="text-sm text-muted-foreground">{t("concertation.noDecision")}</p>
                      )}
                      {item.can_withdraw && (
                        <div>
                          <ConfirmButton
                            question={t("concertation.withdrawQuestion")}
                            confirmLabel={t("concertation.withdraw")}
                            onConfirm={() => withdraw.mutate(item.id)}
                            pending={withdraw.isPending}
                          >
                            {t("concertation.withdraw")}
                          </ConfirmButton>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}

              {added && (
                <p className="rounded-lg bg-primary-soft px-4 py-3" role="status">
                  {t("concertation.section.proposed", { date: added })}
                </p>
              )}
              {upcoming.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("concertation.section.noMeeting")}</p>
              ) : open.length === 0 ? (
                !added && <p className="text-sm text-muted-foreground">{t("concertation.section.allProposed")}</p>
              ) : proposing ? (
                <ProposeForm
                  patientId={patientId}
                  meetings={open}
                  onCancel={() => setProposing(false)}
                  onDone={(meeting) => {
                    setProposing(false);
                    setAdded(day(meeting.meeting_on));
                  }}
                />
              ) : (
                <div>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setProposing(true);
                      setAdded(null);
                    }}
                  >
                    {t("concertation.section.propose")}
                  </Button>
                </div>
              )}
            </>
          );
        }}
      </QueryState>
    </section>
  );
}
