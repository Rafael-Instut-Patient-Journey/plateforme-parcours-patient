"use client";

import { useState } from "react";
import { useTranslation } from "react-i18next";

import { useGroupSessions } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatTime, formatWeekday } from "../../../lib/format";
import { GroupSessionDetail } from "./GroupSessionDetail";
import { GroupSessionForm } from "./GroupSessionForm";

/** Classes and workshops: plan them, fill their places, record who came. */
export function GroupSessionsPage() {
  const { t } = useTranslation();
  const sessions = useGroupSessions();
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="max-w-2xl">
      <PageHeader title={t("groups.title")}>
        {!creating && <Button onClick={() => setCreating(true)}>{t("groups.new")}</Button>}
      </PageHeader>
      <p className="mb-8 text-sm text-muted-foreground">{t("groups.intro")}</p>
      {creating && <GroupSessionForm onDone={() => setCreating(false)} />}
      <QueryState
        query={sessions}
        empty={{
          isEmpty: (list) => list.length === 0,
          title: t("groups.empty"),
          children: <p>{t("groups.emptyHint")}</p>,
        }}
      >
        {(list) => (
          <ul className="mb-8 divide-y divide-border">
            {list.map((session) => {
              const expanded = open === session.id;
              const cancelled = session.status === "cancelled";
              return (
                <li key={session.id} className="flex flex-col gap-5 py-3">
                  <div className="flex w-full flex-wrap items-center justify-between gap-4">
                    <div className="flex min-w-0 flex-1 basis-70 flex-col gap-1">
                      <p>
                        <strong>{session.title}</strong> · {session.professional_name}
                        {cancelled && (
                          <>
                            {" "}
                            <Badge variant="neutral" className="line-through">
                              {t("groups.cancelled")}
                            </Badge>
                          </>
                        )}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {formatWeekday(session.starts_at)}, {formatTime(session.starts_at)}–
                        {formatTime(session.ends_at)} ·{" "}
                        {t("groups.places", { enrolled: session.enrolled, capacity: session.capacity })}
                      </p>
                    </div>
                    <Button
                      variant="secondary"
                      className="h-auto min-h-11 max-w-full py-2 text-left whitespace-normal"
                      aria-expanded={expanded}
                      onClick={() => setOpen(expanded ? null : session.id)}
                    >
                      {expanded
                        ? t("groups.close", { title: session.title })
                        : t("groups.open", { title: session.title })}
                    </Button>
                  </div>
                  {expanded && <GroupSessionDetail sessionId={session.id} />}
                </li>
              );
            })}
          </ul>
        )}
      </QueryState>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
