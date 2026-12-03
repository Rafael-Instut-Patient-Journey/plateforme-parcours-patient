"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { cn } from "cn";
import { useGroupSessions } from "../../../api/scheduling";
import { QueryState } from "../../../components/feedback/QueryState";
import { Button } from "../../../components/forms/Button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "../../../components/layout/PageHeader";
import { formatTime, formatWeekday } from "../../../lib/format";
import { GroupSessionDetail } from "./GroupSessionDetail";
import { GroupSessionForm } from "./GroupSessionForm";

/** How full a session is: the count in words and a thin bar, never colour alone. */
function Places({ enrolled, capacity }: { enrolled: number; capacity: number }) {
  const { t } = useTranslation();
  const share = capacity > 0 ? Math.min(100, (enrolled / capacity) * 100) : 0;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="text-sm text-muted-foreground tabular-nums">{t("groups.places", { enrolled, capacity })}</span>
      <span className="block h-1 w-full overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <span className="block h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
      </span>
    </div>
  );
}

/** Classes and workshops: plan them, fill their places, record who came. */
export function GroupSessionsPage() {
  const { t } = useTranslation();
  const sessions = useGroupSessions();
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title={t("groups.title")}>
        {!creating && (
          <Button onClick={() => setCreating(true)}>
            <Plus size={18} strokeWidth={1.7} aria-hidden="true" /> {t("groups.new")}
          </Button>
        )}
      </PageHeader>
      <p className="mb-6 max-w-3xl text-sm text-muted-foreground">{t("groups.intro")}</p>
      <div className="max-w-5xl">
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
            <ul className="mb-8 divide-y divide-border overflow-hidden rounded-card border border-border bg-card">
              {list.map((session) => {
                const expanded = open === session.id;
                const cancelled = session.status === "cancelled";
                return (
                  <li key={session.id} className="flex flex-col">
                    <div className="grid gap-3 px-4 py-4 sm:grid-cols-12 sm:items-center sm:gap-4 md:px-5">
                      <p className="text-sm tabular-nums sm:col-span-3">
                        <span className="block font-medium first-letter:uppercase">
                          {formatWeekday(session.starts_at)}
                        </span>
                        <span className="text-muted-foreground">
                          {formatTime(session.starts_at)}–{formatTime(session.ends_at)}
                        </span>
                      </p>
                      <div className="flex min-w-0 flex-col gap-0.5 sm:col-span-3">
                        <p className="flex flex-wrap items-center gap-2">
                          <strong
                            className={cn("font-medium break-words", cancelled && "text-muted-foreground line-through")}
                          >
                            {session.title}
                          </strong>
                          {cancelled && <Badge variant="neutral">{t("groups.cancelled")}</Badge>}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {t("groups.mineWith", { name: session.professional_name })}
                        </p>
                      </div>
                      <div className="sm:col-span-3 sm:pr-2">
                        <Places enrolled={session.enrolled} capacity={session.capacity} />
                      </div>
                      <div className="-ml-4 sm:col-span-3 sm:ml-0 sm:justify-self-end">
                        <Button
                          variant="quiet"
                          aria-expanded={expanded}
                          aria-label={
                            expanded
                              ? t("groups.close", { title: session.title })
                              : t("groups.open", { title: session.title })
                          }
                          onClick={() => setOpen(expanded ? null : session.id)}
                        >
                          {expanded ? t("groups.closeShort") : t("groups.openShort")}
                          <ChevronDown
                            size={16}
                            strokeWidth={1.7}
                            className={cn("transition-transform", expanded && "rotate-180")}
                            aria-hidden="true"
                          />
                        </Button>
                      </div>
                    </div>
                    {expanded && (
                      <div className="border-t border-border bg-muted/40 px-4 py-5 md:px-5">
                        <GroupSessionDetail sessionId={session.id} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </QueryState>
      </div>
    </div>
  );
}

// React Router loads a lazy route's component from this export.
