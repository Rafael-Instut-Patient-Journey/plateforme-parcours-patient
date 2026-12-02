import { useTranslation } from "react-i18next";

import { useMyGroupSessions } from "../../../api/scheduling";
import { formatTime, formatWeekday } from "../../../lib/format";

/** The classes and workshops the patient is enrolled in. Nothing is shown when there are none. */
export function MyGroupSessions() {
  const { t } = useTranslation();
  const sessions = useMyGroupSessions();
  const upcoming = (sessions.data ?? []).filter((s) => s.status === "scheduled");
  if (upcoming.length === 0) return null;

  return (
    <section className="mb-8 flex flex-col gap-4" aria-labelledby="my-groups-title">
      <h2 id="my-groups-title" className="text-lg font-semibold tracking-tight">
        {t("groups.mineTitle")}
      </h2>
      <ul className="divide-y divide-border rounded-card border border-border bg-card">
        {upcoming.map((session) => (
          <li key={session.id} className="px-4 py-3 md:px-5">
            <span>
              <strong>{session.title}</strong> {t("groups.mineWith", { name: session.professional_name })}
              <br />
              <span className="text-sm text-muted-foreground">
                {formatWeekday(session.starts_at)}, {formatTime(session.starts_at)}–{formatTime(session.ends_at)}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
